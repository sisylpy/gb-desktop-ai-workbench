export const useMock = import.meta.env.VITE_USE_MOCK !== 'false'

export const apiBase = import.meta.env.VITE_API_BASE ?? '/api'

/** 与 axios `baseURL` + `post('/ai/runs')` 一致，用于联调核对（避免出现 /api/api/ai/runs） */
export function resolvedAiRunCreateUrl(): string {
  const base = (apiBase || '/api').replace(/\/$/, '')
  return `${base}/ai/runs`
}

export function resolvedAiRunEventsUrlPlaceholder(): string {
  const base = (apiBase || '/api').replace(/\/$/, '')
  return `${base}/ai/runs/{runId}/events`
}

export function hasSuspiciousDoubleApiPrefix(): boolean {
  const b = (apiBase || '').replace(/\/$/, '')
  return b.endsWith('/api/api') || b.includes('/api/api/')
}
