import { useEffect, useRef } from 'react'
import cytoscape from 'cytoscape'

const palette = { IP: '#4ca9ff', User: '#b48aff', Device: '#35d6a0', Event: '#f2ca64', Alert: '#ff718c', MitreTechnique: '#ff9c5b', MitreTactic: '#e879cf' }

export default function KnowledgeGraph({ data, onSelect, selectedId, compact = false, focusId }) {
  const host = useRef(null)
  const cyRef = useRef(null)
  const selectRef = useRef(onSelect)
  useEffect(() => { selectRef.current = onSelect }, [onSelect])

  useEffect(() => {
    if (!host.current) return undefined
    const cy = cytoscape({
      container: host.current,
      elements: [],
      minZoom: 0.25,
      maxZoom: 2.5,
      wheelSensitivity: 0.18,
      style: [
        { selector: 'node', style: { 'background-color': 'data(color)', label: 'data(label)', color: '#eaf0ff', 'font-size': compact ? 8 : 10, 'text-wrap': ' ellipsis', 'text-max-width': compact ? 78 : 130, 'text-valign': 'bottom', 'text-margin-y': 6, width: compact ? 30 : 42, height: compact ? 30 : 42, 'border-width': 1, 'border-color': '#ffffff30', 'overlay-opacity': 0 } },
        { selector: 'node[type = "IP"]', style: { 'z-index': 20, 'text-background-color': '#111a29', 'text-background-opacity': 0.97, 'text-background-padding': 3, 'text-outline-color': '#111a29', 'text-outline-width': 1 } },
        { selector: 'node:selected', style: { 'border-width': 3, 'border-color': '#42dfc3', 'overlay-opacity': 0.12, 'overlay-color': '#42dfc3' } },
        { selector: 'node[severity = "critical"]', style: { 'border-width': 3, 'border-color': '#ff5576' } },
        { selector: 'node[severity = "high"]', style: { 'border-width': 2, 'border-color': '#ff9f43' } },
        { selector: 'edge', style: { width: 1.5, 'line-color': '#71809b80', 'target-arrow-color': '#71809b', 'target-arrow-shape': 'triangle', 'curve-style': 'bezier', label: compact ? '' : 'data(label)', color: '#9ba9c1', 'font-size': 8, 'text-background-color': '#111a29', 'text-background-opacity': 0.9, 'text-background-padding': 2 } },
      ],
      layout: { name: 'cose', animate: false, numIter: 120, padding: compact ? 18 : 48, nodeRepulsion: compact ? 7000 : 10500, idealEdgeLength: compact ? 105 : 145, randomize: false },
    })
    cy.on('tap', 'node', event => selectRef.current?.(event.target.data('record')))
    cyRef.current = cy
    const observer = new ResizeObserver(() => cy.resize())
    observer.observe(host.current)
    return () => { observer.disconnect(); cy.destroy(); cyRef.current = null }
  }, [compact])

  useEffect(() => {
    const cy = cyRef.current
    if (!cy) return
    const records = data?.nodes || []
    const wantedNodes = new Set(records.map(node => String(node.id)))
    const wantedEdges = new Map((data?.edges || []).filter(edge => edge.source && edge.target).map(edge => {
      const id = `${encodeURIComponent(edge.source)}|${encodeURIComponent(edge.type)}|${encodeURIComponent(edge.target)}`
      return [id, edge]
    }))
    let addedNode = false
    cy.batch(() => {
      cy.edges().forEach(edge => { if (!wantedEdges.has(edge.id()) || !wantedNodes.has(edge.data('source')) || !wantedNodes.has(edge.data('target'))) edge.remove() })
      cy.nodes().forEach(node => { if (!wantedNodes.has(node.id())) node.remove() })
      records.forEach(node => {
        const id = String(node.id)
        const values = { label: node.label || node.type, type: node.type, color: palette[node.type] || '#8290a8', severity: String(node.properties?.severity || '').toLowerCase(), record: node }
        const existing = cy.getElementById(id)
        if (existing.length) existing.data(values)
        else { cy.add({ data: { id, ...values } }); addedNode = true }
      })
      wantedEdges.forEach((edge, id) => {
        const source = String(edge.source), target = String(edge.target)
        if (!cy.getElementById(source).length || !cy.getElementById(target).length) return
        const values = { source, target, label: edge.type }
        const existing = cy.getElementById(id)
        if (existing.length) existing.data(values)
        else cy.add({ data: { id, ...values } })
      })
    })
    if (addedNode || !cy.nodes().length) cy.layout({ name: 'cose', animate: false, numIter: 120, padding: compact ? 18 : 48, nodeRepulsion: compact ? 7000 : 10500, idealEdgeLength: compact ? 105 : 145, randomize: false }).run()
    if (focusId && cy.getElementById(String(focusId)).length) cy.getElementById(String(focusId)).select()
    else if (selectedId && cy.getElementById(String(selectedId)).length) cy.getElementById(String(selectedId)).select()
  }, [data, compact, focusId, selectedId])

  return <div className={`knowledge-graph-canvas ${compact ? 'compact' : ''}`} ref={host} role="img" aria-label="Interactive Neo4j knowledge graph. Drag nodes and use the mouse wheel to zoom." />
}
