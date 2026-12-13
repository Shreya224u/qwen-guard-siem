import { useMemo, useState } from 'react'
import { Activity, ShieldAlert, ShieldCheck, Database, RefreshCw, Download, Info } from 'lucide-react'
import { EventsLineChart, SeverityDonut, AttackBarChart } from '../components/Charts'
import { formatTimestamp } from '../utils/dateTime'
import GraphOverview from '../components/GraphOverview'

function Kpi({ icon: Icon, label, value, color, sub }) {
  return <article className="kpi-card"><div className="kpi-top"><span>{label}</span><span className={`kpi-icon ${color}`}><Icon size={17}/></span></div><div className="kpi-value">{value}</div><div className="kpi-bottom">{sub}</div></article>
}

const alertCategories = [
  { id: 'T1110', name: 'Brute Force' },
  { id: 'T1046', name: 'Network Service Discovery' },
  { id: 'T1204', name: 'User Execution' },
  { id: 'T1498', name: 'Network Denial of Service' },
  { id: 'T1190', name: 'Exploit Public-Facing Application' },
]

export default function Overview({ events, timeline, activityUnavailable, severity, criticalAlertCount, categorySummary = [], categorySummaryLoading, categorySummaryUnavailable, uploadedFiles = [], activeFilename = '', onSelectFile, onRefresh, onExport, eventsCount, alertsCount, openAlerts, range, onRangeChange, token, onViewGraph }) {
  const [selectedAlertCategory, setSelectedAlertCategory] = useState('T1110')
  const critical = criticalAlertCount ?? events.filter(e => e.recordType === 'alert' && e.severity === 'Critical').length
  const sources = new Set(events.filter(e => e.recordType === 'log').map(e => e.raw?.source || e.raw?.platform).filter(Boolean)).size
  const chartData = useMemo(() => timeline, [timeline])
  const hasActivityData = chartData.some(bucket => bucket.events || bucket.threats || bucket.ingested_events || bucket.ingested_threats)
  const rangeLabel = { '24h': 'last 24 hours', '7d': 'last 7 days', '30d': 'last 30 days', all: 'all available data' }[range] || 'selected range'
  const intervalLabel = { '24h': '3-hour', '7d': 'daily', '30d': 'daily', all: 'daily' }[range] || 'time'
  const selectedCategorySummary = categorySummary.find(category => category.key === selectedAlertCategory)
  const selectedCategory = alertCategories.find(category => category.id === selectedAlertCategory)
  const categoryChartData = categorySummary
    .filter(category => category.count > 0)
    .map(({ name, count }) => ({ name, count }))
  return <div className="page-stack">
    <div className="page-heading"><div><div className="eyebrow">SECURITY OPERATIONS / OVERVIEW</div><h1>Security overview</h1><p>Review records and alerts stored by your SIEM service.</p></div><div className="heading-actions"><button className="secondary-button" onClick={onRefresh}><RefreshCw size={15}/> Refresh</button><button className="primary-button" onClick={onExport} disabled={!events.length}><Download size={15}/> Export CSV</button></div></div>
    <div className="overview-source-toolbar"><div className="info-banner"><Info size={15}/> Overview counts and charts are scoped to the selected uploaded file.</div><label className="overview-upload-select"><span>Uploaded file</span><select className="select-control" value={activeFilename} onChange={event => onSelectFile?.(event.target.value)} disabled={!uploadedFiles.length} aria-label="Select uploaded file for overview">{uploadedFiles.length ? uploadedFiles.map(file => <option key={file.filename} value={file.filename}>{file.filename} — {file.logs_count.toLocaleString()} logs · {file.alerts_count.toLocaleString()} alerts</option>) : <option value="">No uploaded files</option>}</select></label></div>
    <div className="kpi-grid"><Kpi icon={Activity} label="Logs stored" value={eventsCount.toLocaleString()} color="blue" sub="records in SIEM database"/><Kpi icon={ShieldAlert} label="Alerts" value={alertsCount.toLocaleString()} color="orange" sub={`${openAlerts.toLocaleString()} unresolved`}/><Kpi icon={ShieldCheck} label="Critical alerts" value={critical.toLocaleString()} color="red" sub="in the current result set"/><Kpi icon={Database} label="Log sources" value={sources.toLocaleString()} color="green" sub="sources in loaded logs"/></div>
    <div className="chart-grid"><section className="panel chart-panel chart-wide"><div className="panel-header"><div><h3>Event activity</h3><p>Log and alert activity over the selected time range.</p></div><select className="select-control" value={range} onChange={e => onRangeChange(e.target.value)}><option value="24h">Last 24 hours</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="all">All available data</option></select></div>{activityUnavailable ? <div className="chart-empty">Activity data could not be loaded from the SIEM API.</div> : hasActivityData ? <EventsLineChart data={chartData}/> : <div className="chart-empty"><span>No records were found in {rangeLabel}.</span>{range !== 'all' && <button className="secondary-button" type="button" onClick={() => onRangeChange('all')}>View all available data</button>}</div>}</section>
      <section className="panel chart-panel"><div className="panel-header"><div><h3>Severity distribution</h3><p>Hover a segment for meaning and detected values</p></div></div><SeverityDonut data={severity}/></section></div>
    <div className="lower-grid"><section className="panel chart-panel"><div className="panel-header"><div><h3>Alert categories</h3><p>MITRE ATT&amp;CK mapped alerts in the selected file and time range</p></div></div>
        {categorySummaryLoading ? <div className="chart-empty" role="status">Loading alert category data…</div>
          : categorySummaryUnavailable ? <div className="chart-empty" role="alert">Alert category data is unavailable. Refresh the overview and try again.</div>
            : <AttackBarChart data={categoryChartData}/>}
      </section>
      <section className="panel chart-panel latest-records-panel"><div className="panel-header"><div><h3>Latest records</h3><p>Counts and recent alerts for the same mapped categories and time range</p></div><select className="select-control latest-category-select" aria-label="Select alert category" value={selectedAlertCategory} onChange={event => setSelectedAlertCategory(event.target.value)}>{alertCategories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></div>
        {categorySummaryLoading ? <div className="chart-empty" role="status">Loading alert category data…</div>
          : categorySummaryUnavailable ? <div className="chart-empty" role="alert">Alert category data is unavailable. Refresh the overview and try again.</div>
            : <><div className="latest-category-total"><span>{selectedCategory?.name} · {rangeLabel}</span><strong aria-live="polite">{selectedCategorySummary?.count || 0}</strong></div>
              {selectedCategorySummary?.latest_timestamp && <p className="latest-category-time">Latest generated: {formatTimestamp(selectedCategorySummary.latest_timestamp)}</p>}
              {selectedCategorySummary?.latest_alerts?.length ? selectedCategorySummary.latest_alerts.map(alert => <div className="model-row latest-alert-row" key={alert.id}><span className={`severity-dot ${(alert.severity || 'unknown').toLowerCase()}`}/><div className="model-info"><strong>{alert.type || selectedCategory?.name}</strong><small>{alert.severity || 'Unknown'} · {alert.timestamp ? formatTimestamp(alert.timestamp) : 'Timestamp unavailable'}</small></div></div>)
                : <div className="empty-state latest-category-empty"><Activity size={22}/><strong>No matching alerts</strong><span>No {selectedCategory?.name} alerts were generated in this source and time range.</span></div>}</>}
      </section></div>
    <GraphOverview token={token} sourceFile={activeFilename} onViewGraph={onViewGraph}/>
  </div>
}
