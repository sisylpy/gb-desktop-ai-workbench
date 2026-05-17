import { useMock } from './config'
import { request } from './request'

export async function searchKnowledge(query: string): Promise<unknown> {
  if (useMock) {
    return {
      query,
      answer: '（Mock）请在后端接通后展示制度条文与引用来源。',
      citations: [],
    }
  }
  const res = await request.get('/knowledge/search', { params: { q: query } })
  return res.data
}
