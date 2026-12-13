import { apiRequest } from './client'

export const alertsApi = {
  list: ({ skip = 0, limit = 100, sourceFile, token } = {}) => {
    const query = new URLSearchParams({ skip: String(skip), limit: String(limit) })
    if (sourceFile) query.set('source_file', sourceFile)
    return apiRequest(`/alerts?${query}`, { token })
  },
  categorySummary: (range = 'all', sourceFile, token) => {
    const query = new URLSearchParams({ range })
    if (sourceFile) query.set('source_file', sourceFile)
    return apiRequest(`/alerts/category-summary?${query}`, { token })
  },
  severitySummary: (sourceFile, token) => {
    const query = new URLSearchParams()
    if (sourceFile) query.set('source_file', sourceFile)
    return apiRequest(`/alerts/severity-summary?${query}`, { token })
  },
  setStatus: (id, action, token) => apiRequest(`/alerts/${id}/action`, {
    token,
    method: 'PUT',
    body: JSON.stringify({ action }),
  }),
}
