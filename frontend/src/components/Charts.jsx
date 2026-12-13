import { useState } from 'react'
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell, BarChart, Bar } from 'recharts'

const axis = { fill: '#8794aa', fontSize: 11 }
const tooltipStyle = { background: '#11192a', border: '1px solid rgba(133,157,190,.2)', borderRadius: 8, color: '#e5eaf5' }
function ActivityTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const row = payload[0]?.payload || {}
  const logs = Number(row.logs) || 0
  const alerts = Number(row.alerts) || 0
  return <div style={{ ...tooltipStyle, maxWidth: 220, padding: '9px 11px', boxShadow: '0 8px 24px #0006' }}>
    <strong style={{ display: 'block', marginBottom: 6, fontSize: 12 }}>{label}</strong>
    <div className="activity-tooltip-rows">
      <div className="activity-tooltip-row"><i style={{ background: '#5795ff' }}/><span>Logs</span><strong>{logs.toLocaleString()}</strong></div>
      <div className="activity-tooltip-row"><i style={{ background: '#ff5f72' }}/><span>Alerts</span><strong>{alerts.toLocaleString()}</strong></div>
    </div>
  </div>
}

const severityMeaning = {
  Critical: 'Urgent threat indicators; investigate immediately.',
  High: 'High risk indicators; prioritize investigation.',
  Medium: 'Potentially suspicious activity; review the event.',
  Low: 'Low risk or informational activity.',
  Unknown: 'The alert did not provide a recognized severity.',
}

function SeverityTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const { name, count, value, color } = payload[0].payload
  return <div style={{ ...tooltipStyle, padding: '10px 12px', maxWidth: 230, boxShadow: '0 8px 24px #0006' }}>
    <strong style={{ color, display: 'block', marginBottom: 4 }}>{name}</strong>
    <div>{Number(count).toLocaleString()} alerts - {Number(value).toFixed(1)}% of loaded alerts</div>
    <small style={{ display: 'block', marginTop: 5, color: '#aab6c9', lineHeight: 1.45 }}>{severityMeaning[name]}</small>
  </div>
}

export function EventsLineChart({ data = [] }) {
  const [visible, setVisible] = useState({ logs: true, alerts: true })
  if (!data.some(row => row.events || row.threats || row.ingested_events || row.ingested_threats)) return <div className="chart-empty">No log or alert records exist in this time range.</div>
  const chartData = data.map(row => ({
    ...row,
    logs: (Number(row.events) || 0) + (Number(row.ingested_events) || 0),
    alerts: (Number(row.threats) || 0) + (Number(row.ingested_threats) || 0),
  }))
  return <div className="events-chart"><div className="events-chart-plot"><ResponsiveContainer><LineChart data={chartData} margin={{ top: 12, right: 14, left: -10, bottom: 4 }}><CartesianGrid stroke="rgba(133,157,190,.12)" strokeDasharray="3 3"/><XAxis dataKey="time" tick={axis} axisLine={false} tickLine={false} minTickGap={32}/><YAxis tick={axis} axisLine={false} tickLine={false} width={34} allowDecimals={false}/><Tooltip content={<ActivityTooltip/>} wrapperStyle={{ zIndex: 10, pointerEvents: 'none' }}/><Line type="monotone" dataKey="logs" name="Logs" stroke="#5795ff" strokeWidth={1.6} dot={false} activeDot={{ r: 4 }} hide={!visible.logs}/><Line type="monotone" dataKey="alerts" name="Alerts" stroke="#ff5f72" strokeWidth={1.6} dot={false} activeDot={{ r: 4 }} hide={!visible.alerts}/></LineChart></ResponsiveContainer></div><div className="chart-legend" aria-label="Toggle Event Activity series"><button type="button" className={visible.logs ? 'active' : ''} aria-pressed={visible.logs} onClick={() => setVisible(current => ({ ...current, logs: !current.logs }))}><i className="legend-line blue"/> Logs</button><button type="button" className={visible.alerts ? 'active' : ''} aria-pressed={visible.alerts} onClick={() => setVisible(current => ({ ...current, alerts: !current.alerts }))}><i className="legend-line red"/> Alerts</button></div></div>
}

export function SeverityDonut({ data = [] }) {
  if (!data.some(row => row.value > 0)) return <div className="chart-empty">No severity data available.</div>
  return <div className="severity-chart"><ResponsiveContainer><PieChart><Pie data={data} dataKey="value" nameKey="name" innerRadius={58} outerRadius={88} paddingAngle={1.5} stroke="none">{data.map(x => <Cell key={x.name} fill={x.color}/>)}</Pie><Tooltip content={<SeverityTooltip/>}/></PieChart></ResponsiveContainer></div>
}

export function AttackBarChart({ data = [] }) {
  if (!data.length) return <div className="chart-empty">No alert categories available.</div>
  return <div className="category-chart"><ResponsiveContainer><BarChart data={data} layout="vertical" margin={{ top: 3, right: 12, left: 8, bottom: 0 }}><CartesianGrid stroke="rgba(133,157,190,.12)" horizontal={false}/><XAxis type="number" tick={axis} axisLine={false} tickLine={false} allowDecimals={false}/><YAxis type="category" dataKey="name" width={116} tick={axis} axisLine={false} tickLine={false}/><Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'transparent', stroke: 'none' }} wrapperStyle={{ zIndex: 20, pointerEvents: 'none' }} allowEscapeViewBox={{ x: false, y: false }}/><Bar dataKey="count" fill="#36e0c0" radius={[0, 5, 5, 0]} maxBarSize={18}/></BarChart></ResponsiveContainer></div>
}
