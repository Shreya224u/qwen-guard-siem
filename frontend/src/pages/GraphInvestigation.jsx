import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Expand, GitBranch, Network, RefreshCw, Search, X } from 'lucide-react'
import { graphApi } from '../api'
import KnowledgeGraph from '../components/KnowledgeGraph'

const pretty = value => String(value ?? '').replaceAll('_', ' ')

export default function GraphInvestigation({ token, sourceFile = '' }) {
  const [data, setData] = useState({ nodes: [], edges: [] })
  const [selected, setSelected] = useState(null)
  const [search, setSearch] = useState('')
  const [nodeType, setNodeType] = useState('')
  const [severity, setSeverity] = useState('')
  const [relationship, setRelationship] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async (filters = {}) => {
    setBusy(true); setError('')
    try { setData(await graphApi.search({ search, node_type: nodeType, severity, relationship_type: relationship, source_file: sourceFile, ...filters }, token)); setSelected(null) }
    catch (e) { setError(e.message || 'Could not load graph data.') }
    finally { setBusy(false) }
  }, [search, nodeType, severity, relationship, sourceFile, token])

  useEffect(() => { load() }, [sourceFile, token])
  const reset = () => { setSearch(''); setNodeType(''); setSeverity(''); setRelationship(''); setSelected(null); load({ search: '', node_type: '', severity: '', relationship_type: '' }) }
  const expandNode = async node => {
    setBusy(true); setError('')
    try {
      const extra = node.type === 'Alert' && node.properties?.alert_id
        ? await graphApi.alert(node.properties.alert_id, token)
        : await graphApi.neighborhood(node.id, token)
      setData(current => ({ nodes: [...new Map([...current.nodes, ...extra.nodes].map(item => [item.id, item])).values()], edges: [...new Map([...current.edges, ...extra.edges].map(item => [`${item.source}|${item.type}|${item.target}`, item])).values()] }))
    } catch (e) { setError(e.message || 'Could not expand this node.') }
    finally { setBusy(false) }
  }
  const labels = [...new Set(data.nodes.map(node => node.type))].sort()
  const relationships = [...new Set(data.edges.map(edge => edge.type))].sort()

  return <div className="page-stack graph-investigation-page">
    <div className="page-heading"><div><div className="eyebrow">SECURITY OPERATIONS / GRAPH</div><h1>Graph Investigation</h1><p>{sourceFile ? `Explore graph records linked to ${sourceFile}. Initial results are capped at 200 relationship matches.` : 'Select an uploaded file in Overview to load its graph. Initial results are capped at 200 relationship matches.'}</p></div><button className="secondary-button" onClick={() => load()} disabled={busy}><RefreshCw size={15}/> Refresh</button></div>
    <section className="panel graph-toolbar">
      <form className="graph-search" onSubmit={event => { event.preventDefault(); load() }}><Search size={16}/><input aria-label="Search graph entities" placeholder="Search IP, host, alert ID, event…" value={search} onChange={event => setSearch(event.target.value)}/><button className="primary-button" type="submit">Search</button></form>
      <select className="select-control" value={nodeType} onChange={event => { setNodeType(event.target.value); load({ node_type: event.target.value }) }} aria-label="Filter entity type"><option value="">All entity types</option>{labels.map(label => <option key={label}>{label}</option>)}</select>
      <select className="select-control" value={severity} onChange={event => { setSeverity(event.target.value); load({ severity: event.target.value }) }} aria-label="Filter severity"><option value="">All severities</option>{['Critical','High','Medium','Low'].map(value => <option key={value}>{value}</option>)}</select>
      <select className="select-control" value={relationship} onChange={event => { setRelationship(event.target.value); load({ relationship_type: event.target.value }) }} aria-label="Filter relationships"><option value="">All relationships</option>{relationships.map(value => <option key={value}>{value}</option>)}</select>
      <button className="secondary-button" type="button" onClick={reset}><X size={14}/> Clear</button>
    </section>
    {error && <div className="notice error" role="alert"><AlertTriangle size={15}/>{error}</div>}
    <div className="graph-workspace">
      <section className="panel graph-main-panel"><div className="panel-header"><div><h3><GitBranch size={16}/> Knowledge graph</h3><p>{sourceFile ? `Filtered to ${sourceFile}` : 'Select an uploaded file in Overview to load its graph.'}</p></div><span className="graph-live-label"><i/> Neo4j data</span></div>
        {busy && !data.nodes.length ? <div className="chart-empty">Loading graph data…</div> : data.nodes.length ? <KnowledgeGraph data={data} onSelect={node => { setSelected(node); if (node.type === 'Alert' && node.properties?.alert_id) expandNode(node) }} selectedId={selected?.id}/> : <div className="chart-empty">No graph data is available for these filters. Investigated alerts are synced to Neo4j.</div>}
        <div className="graph-legend">{Object.entries({IP:'#4ca9ff',User:'#b48aff',Device:'#35d6a0',Event:'#f2ca64',Alert:'#ff718c',MitreTechnique:'#ff9c5b',MitreTactic:'#e879cf'}).map(([label,color])=><span key={label}><i style={{background:color}}/>{label}</span>)}</div>
      </section>
      <aside className="panel graph-details-panel"><div className="panel-header"><div><h3>Selected entity</h3><p>Properties and connected records</p></div></div>
        {!selected ? <div className="graph-detail-empty"><Network size={22}/><span>Select a graph node to see its stored details.</span></div> : <><div className="graph-selected-heading"><span className="graph-entity-dot" style={{background:{IP:'#4ca9ff',User:'#b48aff',Device:'#35d6a0',Event:'#f2ca64',Alert:'#ff718c',MitreTechnique:'#ff9c5b',MitreTactic:'#e879cf'}[selected.type] || '#8290a8'}}/><div><strong>{selected.label}</strong><small>{selected.type}</small></div></div><dl className="graph-property-list">{Object.entries(selected.properties || {}).map(([key,value])=><div key={key}><dt>{pretty(key)}</dt><dd>{typeof value === 'object' ? JSON.stringify(value) : String(value)}</dd></div>)}</dl><div className="graph-related"><strong>Connected relationships</strong>{data.edges.filter(edge => edge.source === selected.id || edge.target === selected.id).map(edge => { const id = edge.source === selected.id ? edge.target : edge.source; const node = data.nodes.find(item => item.id === id); return <div key={`${edge.source}-${edge.type}-${edge.target}`}><span>{edge.type}</span><button onClick={() => setSelected(node)}>{node?.label || id}</button></div> })}</div><button className="primary-button graph-expand-button" onClick={() => expandNode(selected)} disabled={busy || !sourceFile || selected.type !== 'Alert'}><Expand size={14}/> {selected.type === 'Alert' ? 'Load alert investigation graph' : sourceFile ? 'Connections shown for selected file' : 'Select a file first'}</button></>}
      </aside>
    </div>
    <div className="graph-note">Graph paths show stored relationships and timestamps only; they do not by themselves confirm an attack sequence.</div>
  </div>
}
