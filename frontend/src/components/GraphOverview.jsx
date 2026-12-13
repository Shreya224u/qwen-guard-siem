import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { AlertTriangle, Network, RefreshCw } from 'lucide-react'
import { graphApi } from '../api'
const KnowledgeGraph = lazy(() => import('./KnowledgeGraph'))

export default function GraphOverview({ token, sourceFile = '', onViewGraph }) {
  const [graph, setGraph] = useState(null)
  const [selected, setSelected] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const requestId = useRef(0)
  const load = () => {
    const currentRequest = ++requestId.current
    setLoading(true); setError(''); setGraph(null); setSelected(null)
    graphApi.overview(sourceFile, token)
      .then(result => { if (currentRequest === requestId.current) setGraph(result) })
      .catch(e => { if (currentRequest === requestId.current) setError(e.message || 'Knowledge graph could not be loaded.') })
      .finally(() => { if (currentRequest === requestId.current) setLoading(false) })
  }
  useEffect(() => {
    load()
    return () => { requestId.current += 1 }
  }, [token, sourceFile])
  const summary = graph?.summary || {}
  return <section className="panel graph-overview-panel">
    <div className="panel-header"><div><h3><Network size={16}/> Knowledge graph</h3><p>{sourceFile ? `Graph records linked to ${sourceFile}` : 'All connected entities and security records stored in Neo4j'}</p></div><div className="heading-actions"><button className="secondary-button graph-refresh" onClick={load} disabled={loading} aria-label="Refresh knowledge graph"><RefreshCw size={14}/></button><button className="primary-button" onClick={onViewGraph}>View Full Graph</button></div></div>
    <div className="graph-overview-metrics">{[["Nodes",summary.nodes],["Relationships",summary.relationships],["High/Critical alerts",summary.suspicious]].map(([label,value])=><div key={label}><span>{label}</span><strong>{Number(value || 0).toLocaleString()}</strong></div>)}</div>
    {loading && !graph ? <div className="chart-empty">Loading Neo4j graph preview…</div>
      : error ? <div className="graph-overview-state"><AlertTriangle size={17}/><span>{error}</span></div>
        : graph?.nodes?.length ? <div className="graph-overview-content"><Suspense fallback={<div className="chart-empty">Preparing interactive graph…</div>}><KnowledgeGraph data={graph} compact onSelect={setSelected}/></Suspense>{selected && <div className="graph-preview-selection"><strong>{selected.label}</strong><span>{selected.type}{selected.properties?.severity ? ` · ${selected.properties.severity}` : ''}</span></div>}</div>
          : <div className="chart-empty">{sourceFile ? 'No graph records for this file are synced under the current account. Sign in to the account that investigated alerts from this upload, or investigate its alerts first.' : 'Select an uploaded file above to view its graph records.'}</div>}
  </section>
}
