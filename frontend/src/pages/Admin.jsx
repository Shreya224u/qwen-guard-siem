import { useCallback, useEffect, useMemo, useState } from 'react'
import { Activity, Download, Eye, MessageSquareText, RefreshCw, Search, ShieldCheck, Star, Users } from 'lucide-react'
import { adminApi } from '../api'
import { formatDate, formatTimestamp } from '../utils/dateTime'
import Modal from '../components/Modal'

export default function Admin({ token }) {
  const [users, setUsers] = useState([])
  const [activity, setActivity] = useState([])
  const [feedback, setFeedback] = useState([])
  const [query, setQuery] = useState('')
  const [feedbackQuery, setFeedbackQuery] = useState('')
  const [section, setSection] = useState('users')
  const [loading, setLoading] = useState(true)
  const [savingUserId, setSavingUserId] = useState(null)
  const [feedbackOffset, setFeedbackOffset] = useState(0)
  const [hasMoreFeedback, setHasMoreFeedback] = useState(false)
  const [loadingAttachmentId, setLoadingAttachmentId] = useState(null)
  const [previewAttachment, setPreviewAttachment] = useState(null)
  const [error, setError] = useState('')

  const loadUsers = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await adminApi.users(token)
      setUsers(Array.isArray(result) ? result : result.users || [])
    } catch (requestError) {
      setError(requestError.message || 'Could not load user accounts.')
    } finally {
      setLoading(false)
    }
  }, [token])

  const loadActivity = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await adminApi.activity(100, token)
      setActivity(Array.isArray(result) ? result : [])
    } catch (requestError) {
      setError(requestError.message || 'Could not load account activity.')
    } finally {
      setLoading(false)
    }
  }, [token])

  const loadFeedback = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await adminApi.feedback(0, 50, token)
      setFeedback(result.items || [])
      setFeedbackOffset(result.next_skip || 0)
      setHasMoreFeedback(Boolean(result.has_more))
    } catch (requestError) {
      setError(requestError.message || 'Could not load submitted feedback.')
    } finally {
      setLoading(false)
    }
  }, [token])

  const loadCurrentSection = section === 'activity' ? loadActivity : section === 'feedback' ? loadFeedback : loadUsers
  useEffect(() => { loadCurrentSection() }, [loadCurrentSection])

  const updateRole = async account => {
    const role = account.role === 'admin' ? 'analyst' : 'admin'
    setSavingUserId(account.id)
    setError('')
    try {
      const updated = await adminApi.updateRole(account.id, role, token)
      setUsers(current => current.map(user => user.id === updated.id ? updated : user))
    } catch (requestError) {
      setError(requestError.message || 'Could not update this account role.')
    } finally {
      setSavingUserId(null)
    }
  }

  const visibleUsers = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return users
    return users.filter(user => `${user.username || ''} ${user.email || ''} ${user.phone || ''} ${user.role || ''}`.toLowerCase().includes(term))
  }, [users, query])

  const visibleFeedback = useMemo(() => {
    const term = feedbackQuery.trim().toLowerCase()
    if (!term) return feedback
    return feedback.filter(item => [
      item.username, item.account_email, item.name, item.email, item.category,
      item.visit_reason, item.found_what_needed, item.comments,
    ].join(' ').toLowerCase().includes(term))
  }, [feedback, feedbackQuery])

  const activityByUser = useMemo(() => {
    const groups = new Map()
    activity.forEach(entry => {
      const username = entry.user || 'Unknown user'
      if (!groups.has(username)) groups.set(username, [])
      groups.get(username).push(entry)
    })
    return Array.from(groups, ([username, actions]) => ({ username, actions }))
  }, [activity])

  const loadMoreFeedback = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await adminApi.feedback(feedbackOffset, 50, token)
      setFeedback(current => [...current, ...(result.items || [])])
      setFeedbackOffset(result.next_skip || feedbackOffset)
      setHasMoreFeedback(Boolean(result.has_more))
    } catch (requestError) {
      setError(requestError.message || 'Could not load more feedback.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => () => {
    if (previewAttachment?.url) URL.revokeObjectURL(previewAttachment.url)
  }, [previewAttachment])

  const previewFeedbackAttachment = async item => {
    setLoadingAttachmentId(item.id)
    setError('')
    try {
      const blob = await adminApi.feedbackAttachment(item.id, token)
      const url = URL.createObjectURL(blob)
      setPreviewAttachment({ ...item, url })
    } catch (requestError) {
      setError(requestError.message || 'Could not preview the feedback attachment.')
    } finally {
      setLoadingAttachmentId(null)
    }
  }

  return <div className="page-stack admin-page">
    <div className="page-heading">
      <div><span className="eyebrow">ACCOUNT MANAGEMENT</span><h1>Admin</h1><p>Review SIEM AI accounts, activity, and submitted feedback.</p></div>
      <button className="secondary-button" type="button" onClick={loadCurrentSection} disabled={loading}><RefreshCw size={14} className={loading ? 'admin-refreshing' : ''}/>Refresh</button>
    </div>
    <div className="admin-summary panel"><span className="admin-summary-icon"><Users size={18}/></span><div><small>Registered accounts</small><strong>{users.length.toLocaleString()}</strong></div><span className="admin-summary-note"><ShieldCheck size={14}/> Admin-only controls</span></div>
    <div className="admin-tabs" role="tablist" aria-label="Admin sections">
      <button type="button" role="tab" aria-selected={section === 'users'} className={section === 'users' ? 'active' : ''} onClick={() => setSection('users')}><Users size={14}/> User access</button>
      <button type="button" role="tab" aria-selected={section === 'activity'} className={section === 'activity' ? 'active' : ''} onClick={() => setSection('activity')}><Activity size={14}/> Activity log</button>
      <button type="button" role="tab" aria-selected={section === 'feedback'} className={section === 'feedback' ? 'active' : ''} onClick={() => setSection('feedback')}><MessageSquareText size={14}/> Feedback review</button>
    </div>
    {error && <div className="notice error" role="alert">{error.includes('404') || /not found/i.test(error) ? 'The requested protected admin API is not available on the backend.' : error}</div>}
    {section === 'users' && <>
    <section className="panel admin-users-panel">
      <div className="admin-users-toolbar"><div><h2>User accounts</h2><p>Manage account roles. Passwords and sign-in secrets are never displayed.</p></div><label className="admin-search"><Search size={16}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search users…" aria-label="Search user accounts"/></label></div>
      {loading && <div className="admin-empty">Loading user accounts…</div>}
      {!loading && !error && visibleUsers.length === 0 && <div className="admin-empty">{users.length ? 'No accounts match your search.' : 'No user accounts found.'}</div>}
      {!loading && !error && visibleUsers.length > 0 && <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Username</th><th>Email</th><th>Mobile</th><th>Role</th><th>Created</th><th>Access</th></tr></thead><tbody>{visibleUsers.map(account => <tr key={account.id}><td><strong>{account.username || '—'}</strong></td><td>{account.email || '—'}</td><td>{account.phone || 'Not provided'}</td><td><span className={`admin-role role-${String(account.role || 'analyst').toLowerCase()}`}>{account.role || 'analyst'}</span></td><td>{account.created_at ? formatDate(account.created_at) : '—'}</td><td><button className="secondary-button admin-role-button" type="button" disabled={savingUserId === account.id} onClick={() => updateRole(account)}>{savingUserId === account.id ? 'Saving…' : account.role === 'admin' ? 'Make analyst' : 'Make admin'}</button></td></tr>)}</tbody></table></div>}
    </section>
    </>}
    {section === 'activity' && <section className="panel admin-users-panel">
      <div className="admin-users-toolbar"><div><h2>Recent activity</h2><p>Sign-ins, security operations, and administrative role changes.</p></div></div>
      {loading && <div className="admin-empty">Loading activity…</div>}
      {!loading && !error && activity.length === 0 && <div className="admin-empty">No recorded activity yet.</div>}
      {!loading && !error && activityByUser.length > 0 && <div className="admin-activity-groups">{activityByUser.map(({ username, actions }) => <details className="admin-activity-user" key={username}>
        <summary><strong>{username}</strong><span>{actions.length} {actions.length === 1 ? 'action' : 'actions'}</span></summary>
        <ul className="admin-activity-list">{actions.map(entry => <li key={entry.id}>
          <time>{entry.timestamp ? formatTimestamp(entry.timestamp) : '—'}</time>
          <strong>{String(entry.action || '').replaceAll('_', ' ')}</strong>
          {entry.target && <span>{entry.target}</span>}
        </li>)}</ul>
      </details>)}</div>}
    </section>}
    {section === 'feedback' && <section className="panel admin-users-panel admin-feedback-panel">
      <div className="admin-users-toolbar"><div><h2>Submitted feedback</h2><p>Newest submissions first. Feedback is linked to the account that submitted it.</p></div><label className="admin-search"><Search size={16}/><input value={feedbackQuery} onChange={event => setFeedbackQuery(event.target.value)} placeholder="Search feedbackâ€¦" aria-label="Search submitted feedback"/></label></div>
      {loading && <div className="admin-empty">Loading feedbackâ€¦</div>}
      {!loading && !error && feedback.length === 0 && <div className="admin-empty">No feedback submissions yet.</div>}
      {!loading && !error && feedback.length > 0 && visibleFeedback.length === 0 && <div className="admin-empty">No feedback matches your search.</div>}
      {!loading && !error && visibleFeedback.length > 0 && <div className="admin-feedback-list">{visibleFeedback.map(item => <article className="admin-feedback-card" key={item.id}>
        <div className="admin-feedback-heading"><div><span className="admin-role">{item.category}</span><h3>Feedback #{item.id}</h3></div><span className="admin-feedback-rating"><Star size={14} fill="currentColor"/>{item.star_rating}/5</span></div>
        <div className="admin-feedback-byline"><strong>{item.username || item.name || 'Unknown user'}</strong><span>{item.account_email || item.email || 'No email provided'}</span><time>{item.created_at ? formatTimestamp(item.created_at) : 'Date unavailable'}</time></div>
        <div className="admin-feedback-details">
          <div><span>Reason for visit</span><p>{item.visit_reason}</p></div>
          <div><span>Found what they needed</span><p>{String(item.found_what_needed || '').replaceAll('_', ' ')}</p></div>
          <div className="admin-feedback-comments"><span>Comments</span><p>{item.comments}</p></div>
        </div>
        {item.attachment_name && <div className="admin-feedback-attachment"><span>Attachment: {item.attachment_name}</span><button className="secondary-button" type="button" disabled={loadingAttachmentId === item.id} onClick={() => previewFeedbackAttachment(item)}><Eye size={14}/>{loadingAttachmentId === item.id ? 'Openingâ€¦' : 'Preview attachment'}</button></div>}
      </article>)}</div>}
      {!loading && hasMoreFeedback && <div className="admin-feedback-more"><button className="secondary-button" type="button" onClick={loadMoreFeedback}>Load more feedback</button></div>}
    </section>}
    {previewAttachment && <Modal className="admin-attachment-modal" title={previewAttachment.attachment_name} onClose={() => setPreviewAttachment(null)}>
      <div className="admin-attachment-preview">
        {previewAttachment.attachment_type?.startsWith('image/')
          ? <img src={previewAttachment.url} alt={previewAttachment.attachment_name}/>
          : previewAttachment.attachment_type?.startsWith('video/')
            ? <video src={previewAttachment.url} controls preload="metadata"/>
            : <p>Preview is unavailable for this file type.</p>}
        <a className="secondary-button" href={previewAttachment.url} download={previewAttachment.attachment_name}><Download size={14}/>Download a copy</a>
      </div>
    </Modal>}
  </div>
}
