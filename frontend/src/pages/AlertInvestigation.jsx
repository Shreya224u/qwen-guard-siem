import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, CheckCircle2, Clock3, Crosshair, Globe2, LoaderCircle, ShieldAlert, TerminalSquare } from 'lucide-react'
import { logsApi } from '../api'
import { formatTimestamp } from '../utils/dateTime'

const show = value => value === undefined || value === null || value === '' ? 'Not available' : String(value)
const sourceIdFrom = raw => {
  const candidates = [raw?.source_id, raw?.source_ip, raw?.src_ip, raw?.ip_address]
  return candidates.find(value => {
    const normalized = String(value || '').trim()
    return normalized && normalized !== '0.0.0.0'
  }) || null
}
const destinationFrom = raw => {
  const log = String(raw?.raw_log || '')
  const match = log.match(/(?:destination(?:_ip|_id)?|dst(?:_ip)?|remote_addr|target_ip)[=: ]+([\w.:/-]+)/i)
  return raw?.destination_id || raw?.destination_ip || raw?.dst_ip || match?.[1] || null
}
const accountFrom = raw => {
  const direct = [raw?.username, raw?.user, raw?.account, raw?.target_user]
    .map(value => String(value || '').trim())
    .find(Boolean)
  if (direct) return direct
  const match = String(raw?.raw_log || '').match(/(?:username|target_user|account|user)[=: ]+["']?([^\s,"']+)/i)
  return match?.[1] || null
}
const diagnosis = (alert, raw) => {
  const category = `${alert.type || ''} ${alert.message || ''} ${raw?.alert_type || ''} ${raw?.rule_name || ''} ${raw?.event_type || ''} ${raw?.description || ''}`.toLowerCase()
  const source = sourceIdFrom(raw)
  const destination = destinationFrom(raw)
  const account = accountFrom(raw)
  const sourceLabel = source ? `source ${source}` : 'recorded source'
  const accountLabel = account ? `account ${account}` : 'affected account'
  if (/brute|failed login|authentication/.test(category)) return {
    issue: 'This alert indicates repeated or unusual authentication activity. It may be an attempt to guess credentials, but the event log alone does not confirm whether an account was accessed.',
    steps: [
      `Review nearby authentication events from the ${sourceLabel} for the ${accountLabel}; compare their timing with expected activity.`,
      `Check whether the ${accountLabel} had a successful sign-in after these attempts, and revoke any session you confirm is unauthorized.`,
      `If the attempts are unauthorized, reset the affected credential and enable multi-factor authentication; rate-limit the source only after confirming it is not a trusted service.`,
    ],
  }
  if (/port scan|scan|reconnaissance/.test(category)) return {
    issue: 'This alert indicates probing or scanning behavior against a host or service. The available event identifies the signal, but further logs are needed to confirm whether a service was reached or exploited.',
    steps: [
      `Review the ports contacted on ${destination ? `destination ${destination}` : 'the destination host'} and check firewall logs for successful connections.`,
      `Compare the ${sourceLabel} with approved scanners and monitoring systems before rate-limiting it.`,
      'Confirm exposed services are expected and patched, then watch for later connection or exploit attempts.',
    ],
  }
  if (/ddos|denial.of.service|flood/.test(category)) return {
    issue: 'This alert indicates a possible traffic flood. Confirm service impact and traffic patterns before applying a block, since distributed traffic may come from many sources.',
    steps: [
      `Check availability and traffic metrics for ${destination ? `destination ${destination}` : 'the affected service'} at the alert time.`,
      'Compare request rates and network volume with the normal baseline, then check whether legitimate users were affected.',
      'If an attack is confirmed, apply rate limits or upstream DDoS protection and coordinate with the hosting or network provider.',
    ],
  }
  if (/sql[ _-]?injection|database injection|web exploit/.test(category)) return {
    issue: 'This alert indicates a request may contain an injection attempt. Verify the request and application response before treating it as a successful exploit.',
    steps: [
      `Inspect the matching web request and application logs for ${destination ? `destination ${destination}` : 'the affected endpoint'}; check whether the request returned data or an error.`,
      'Confirm the affected code uses parameterized database queries and review related database access for unexpected results.',
      `If exploitation is confirmed, temporarily protect the affected endpoint, fix the input handling, and block the ${sourceLabel} only when validated.`,
    ],
  }
  if (/malware|ransom|virus/.test(category)) return {
    issue: 'This alert indicates activity classified as potentially malicious software. Treat the affected host as at risk until endpoint evidence confirms what executed and whether it spread.',
    steps: [
      `Check endpoint detections and process activity on ${destination ? `host ${destination}` : 'the affected host'} to confirm whether the file or process executed.`,
      'If active malicious behavior is confirmed, isolate the host and look for the same indicator on other devices.',
      'Remove the malicious artifact, restore from a trusted source if needed, and verify the host before reconnecting it.',
    ],
  }
  if (/spam|phish|email/.test(category)) return {
    issue: 'This alert indicates a potentially unwanted or phishing message. The event by itself does not prove that a recipient opened a link or submitted credentials.',
    steps: [
      `Review the sender, links, attachments, and delivery details for ${account ? `recipient ${account}` : 'the recipient'}.`,
      'Quarantine the message and search mailboxes for copies with the same sender, links, or attachment hash.',
      'If a recipient opened a link or entered credentials, reset that account’s password and review its recent sign-ins.',
    ],
  }
  if (/unauthorized|privilege|access violation/.test(category)) return {
    issue: 'This alert indicates access that may not match the account or system policy. Confirm the identity and permissions before changing access.',
    steps: [
      `Verify the sign-in or access event for the ${accountLabel} against the user’s role and expected activity.`,
      `Review actions from the ${sourceLabel} after access was granted, including changes to accounts, data, or permissions.`,
      'If access was unauthorized, revoke active sessions, disable or reset the affected account, and preserve the related audit logs.',
    ],
  }
  if (/powershell|script execution|command shell/.test(category)) return {
    issue: 'This alert indicates potentially suspicious script or shell activity. Review the command and process context before stopping a process, since administrators may use these tools legitimately.',
    steps: [
      `Review the script or command line and its parent process on ${destination ? `host ${destination}` : 'the affected host'}.`,
      'Check who launched it, what files or network locations it accessed, and whether the activity matches an approved task.',
      'If unauthorized, contain the host, stop the confirmed malicious process, and check for persistence or related activity.',
    ],
  }
  if (/process creation|suspicious process/.test(category)) return {
    issue: 'This alert indicates a process start that matched a suspicious pattern. The process name alone is not enough to establish that it is malicious.',
    steps: [
      `Inspect the process name, command line, parent process, and file location on ${destination ? `host ${destination}` : 'the affected host'}.`,
      'Check the file signature or hash and review nearby process and network events for unexpected behavior.',
      'If the process is confirmed malicious, isolate the host and remove the file or persistence mechanism before restoring service.',
    ],
  }
  if (/anomal|isolation forest|random forest|machine learning|\bml_/.test(category)) return {
    issue: 'The machine-learning detector found activity that differs from its learned patterns. This is a lead for review, not proof of an attack.',
    steps: [
      `Compare the event from the ${sourceLabel} with normal activity for this host, account, and time of day.`,
      'Review related events and the detector’s confidence alongside the original log fields to identify what made this event unusual.',
      'If other evidence confirms a threat, contain the affected account or system using the response steps for the confirmed cause; otherwise record the expected behavior.',
    ],
  }
  return {
    issue: `The SIEM raised this ${show(alert.type).toLowerCase()} alert based on the event details below. The alert describes a potential security issue; the supplied event data should be reviewed before treating the activity as confirmed malicious.`,
    steps: [
      `Validate the ${sourceLabel}${destination ? ` and destination ${destination}` : ''} against expected activity for this system.`,
      `Review related events around the detection time for the ${accountLabel} and affected service.`,
      'Choose containment only after confirming the cause, then verify that related activity has stopped.',
    ],
  }
}

export default function AlertInvestigation({ alert, onBack, onResolve }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [relatedLog, setRelatedLog] = useState(null)
  const raw = useMemo(() => ({ ...(alert.raw || {}), ...(relatedLog || {}) }), [alert.raw, relatedLog])
  useEffect(() => {
    if (raw.raw_log || !raw.log_id) return undefined
    let active = true
    logsApi.list({ limit: 500 }).then(result => {
      const log = result.logs?.find(item => Number(item.id) === Number(raw.log_id))
      if (active && log) setRelatedLog(log)
    }).catch(() => {})
    return () => { active = false }
  }, [raw.log_id, raw.raw_log])
  const guide = useMemo(() => diagnosis(alert, raw), [alert, raw])
  const isResolved = alert.status === 'Resolved'
  const resolve = async () => {
    setBusy(true); setError('')
    try { const ok = await onResolve(alert); if (!ok) setError('The alert could not be resolved. Check the server connection and try again.') }
    catch { setError('The alert could not be resolved. Check the server connection and try again.') }
    finally { setBusy(false) }
  }
  return <div className="page-stack investigation-page">
    <div className="page-heading"><div><div className="eyebrow">ALERT QUEUE / INVESTIGATION</div><h1>Alert investigation</h1><p>Review the evidence, understand the signal, and record the alert outcome.</p></div><button type="button" className="secondary-button" onClick={onBack}><ArrowLeft size={15}/> Back to alert queue</button></div>
    <section className="investigation-hero panel"><div className="investigation-hero-icon"><ShieldAlert size={21}/></div><div className="investigation-hero-copy"><span>{show(alert.id)} <i>·</i> {show(alert.type)}</span><h2>{show(alert.message || raw.description || raw.rule_name)}</h2><p>Detected {alert.time ? formatTimestamp(alert.time) : 'time not provided'} <i>·</i> {show(alert.source)}</p></div><span className={`severity-badge ${String(alert.severity).toLowerCase()}`}>{alert.severity}</span></section>
    <div className="investigation-facts">
      <div className="investigation-fact panel"><span><Globe2 size={14}/> Source ID</span><strong>{show(sourceIdFrom(raw))}</strong></div>
      <div className="investigation-fact panel"><span><Crosshair size={14}/> Destination ID</span><strong>{show(destinationFrom(raw))}</strong></div>
      <div className="investigation-fact panel"><span><Clock3 size={14}/> Resolution time</span><strong>{raw.resolved_at ? formatTimestamp(raw.resolved_at) : isResolved ? 'Recorded; refresh to load timestamp' : 'Not resolved'}</strong></div>
      <div className="investigation-fact panel"><span><TerminalSquare size={14}/> MITRE ATT&amp;CK</span><strong>{raw.mitre_technique_id ? `${raw.mitre_technique_id} · ${raw.mitre_technique_name || 'Technique'}` : 'No technique mapped'}</strong><small>{raw.mitre_tactic || ''}</small></div>
    </div>
    <div className="investigation-columns">
      <section className="panel investigation-content"><div className="panel-header"><div><h3>What happened</h3><p>Plain-language assessment in English</p></div></div><p>{raw.investigation_reason || guide.issue}</p><div className="investigation-evidence"><strong>Event evidence</strong><pre>{show(raw.raw_log || alert.message)}</pre></div></section>
      <section className="panel investigation-content"><div className="panel-header"><div><h3>Recommended resolution</h3><p>Steps based on this alert type and its available evidence</p></div></div><ol className="resolution-steps">{guide.steps.map((step, index) => <li key={index}><span>{index + 1}</span><p>{step}</p></li>)}</ol></section>
    </div>
    <section className="panel resolution-panel"><div className="resolution-panel-copy"><span className="eyebrow">RESPONSE</span><h3>{isResolved ? 'Alert resolved' : 'Resolve this alert'}</h3><p>{isResolved ? `This alert is marked resolved${raw.resolved_at ? ` at ${formatTimestamp(raw.resolved_at)}` : ''}.` : 'After validating and applying the appropriate remediation, mark this alert as resolved. The SIEM records the status and resolution time.'}</p>{error && <small className="resolution-error">{error}</small>}</div><button type="button" className="primary-button" onClick={resolve} disabled={busy || isResolved}>{busy ? <LoaderCircle className="investigation-spinner" size={15}/> : <CheckCircle2 size={15}/>} {busy ? 'Saving…' : isResolved ? 'Resolved' : 'Mark as resolved'}</button></section>
  </div>
}
