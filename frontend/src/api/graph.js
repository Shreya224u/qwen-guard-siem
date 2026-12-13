import { apiRequest } from './client'

const queryString = params => {
  const query = new URLSearchParams()
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim()) query.set(key, String(value).trim())
  })
  return query.toString()
}

export const graphApi = {
  overview: (sourceFile, token) => apiRequest(`/graph/overview?${queryString({ source_file: sourceFile })}`, { token }),
  search: (params = {}, token) => apiRequest(`/graph/search?${queryString({ limit: 200, ...params })}`, { token }),
  neighborhood: (id, token) => apiRequest(`/graph/node/${encodeURIComponent(id)}/neighborhood`, { token }),
  alert: (id, token) => apiRequest(`/graph/alert/${encodeURIComponent(id)}`, { token }),
}
