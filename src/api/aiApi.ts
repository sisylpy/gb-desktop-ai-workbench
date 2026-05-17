import type {
  SendAiMessageRequest,
  CreateAiRunRequest,
  AiMessage,
  AiRunStartResult,
} from '@/types/ai'
import { useMock } from './config'
import { request } from './request'
import * as mock from './mock/aiMock'

export async function sendAiMessage(data: SendAiMessageRequest): Promise<AiMessage> {
  if (useMock) return mock.sendAiMessage(data)
  const res = await request.post<AiMessage>('/ai/messages', data)
  return res.data
}

/** 可与 console 打点一致，便于与 Network 对齐 */
export function buildAiRunRequestBody(data: CreateAiRunRequest): Record<string, unknown> {
  const body: Record<string, unknown> = {
    userId: data.userId,
    departmentId: data.departmentId,
    distributerId: data.distributerId,
    message: data.message,
  }
  if (data.conversationId != null) body.conversationId = data.conversationId
  if (data.scopeMode != null) body.scopeMode = data.scopeMode
  if (data.advisorId != null) body.advisorId = data.advisorId
  return body
}

function parseRunStartResponse(raw: Record<string, unknown>): AiRunStartResult {
  const runIdRaw = raw.runId ?? raw.run_id
  const runIdNum = typeof runIdRaw === 'number' ? runIdRaw : Number(runIdRaw)
  if (runIdRaw == null || Number.isNaN(runIdNum)) {
    throw new Error('创建 Run 失败：响应中缺少 runId')
  }
  const cidRaw = raw.conversationId ?? raw.conversation_id
  let conversationId: number | undefined
  if (cidRaw !== undefined && cidRaw !== null) {
    const n = typeof cidRaw === 'number' ? cidRaw : Number(cidRaw)
    if (!Number.isNaN(n)) conversationId = n
  }
  const status = typeof raw.status === 'string' ? raw.status : undefined
  return { runId: runIdNum, conversationId, status }
}

export async function createAiRun(data: CreateAiRunRequest): Promise<AiRunStartResult> {
  if (useMock) {
    console.log('[AI RUN] POST /api/ai/runs (mock path) payload', JSON.stringify(data))
    return mock.createAiRun(data)
  }
  const body = buildAiRunRequestBody(data)
  console.log('[AI RUN] POST /api/ai/runs body', JSON.stringify(body))
  const res = await request.post<Record<string, unknown>>('/ai/runs', body)
  const raw = res.data as unknown
  const inner = unwrapAiRunDetailBody(raw)
  const rec =
    inner !== null && typeof inner === 'object' && !Array.isArray(inner)
      ? (inner as Record<string, unknown>)
      : (raw as Record<string, unknown>)
  return parseRunStartResponse(rec)
}

export async function stopAiRun(_runId: number): Promise<void> {
  if (useMock) return mock.stopAiRun(_runId)
  await request.post(`/ai/runs/${_runId}/stop`)
}

/**
 * GET /ai/runs/{id} 专用：Many 后端为 `{ code, data: { run... } }`，axios 的 `response.data` 是外层。
 * 调试面板「原始 JSON」保留 **raw**；解析 harnessDebug 等使用 **payload**（剥壳后）。
 */
export interface AiRunDetailResult {
  httpStatus: number
  /** 与浏览器 Network 里该 GET 的响应体一致（未剥壳） */
  raw: unknown
  /** 剥掉 CommonResult/R.data 等一层或多层 `.data` 后，供 buildAiRunDebugFields 使用 */
  payload: unknown
}

/** POST/GET 共用：剥掉 CommonResult 等包装，供解析 run/harness 字段 */
export function unwrapAiRunDetailBody(body: unknown): unknown {
  let cur: unknown = body
  for (let depth = 0; depth < 3; depth++) {
    if (cur === null || typeof cur !== 'object') break
    const o = cur as Record<string, unknown>
    const innerCandidate = o.data ?? o.result
    if (innerCandidate === null || innerCandidate === undefined || typeof innerCandidate !== 'object') break

    const innerObj = innerCandidate as Record<string, unknown>
    const outerLooksWrapped =
      'code' in o ||
      'success' in o ||
      ('message' in o && typeof o.message === 'string') ||
      ('msg' in o && typeof o.msg === 'string')

    const innerLooksLikeRunPayload =
      'harnessDebug' in innerObj ||
      'harness_debug' in innerObj ||
      'runId' in innerObj ||
      'run_id' in innerObj ||
      'conversationId' in innerObj ||
      'conversation_id' in innerObj

    if (outerLooksWrapped || innerLooksLikeRunPayload) {
      cur = innerCandidate
      continue
    }
    break
  }
  return cur
}

export async function getAiRunDetail(_runId: number): Promise<AiRunDetailResult> {
  if (useMock) {
    const raw = await mock.getAiRunDetail(_runId)
    return { httpStatus: 200, raw, payload: raw }
  }
  const res = await request.get<unknown>(`/ai/runs/${_runId}`)
  const raw = res.data
  const payload = unwrapAiRunDetailBody(raw)
  const log = import.meta.env.DEV || import.meta.env.VITE_AI_RUN_DEBUG === 'true'
  if (log) {
    const url = `${res.config.baseURL ?? ''}${res.config.url ?? ''}`
    console.log(`[AI RUN DEBUG] GET ${url} → HTTP ${res.status}`)
    console.log('[AI RUN DEBUG] (1) response.data 完整 JSON（Network 响应体）:', raw)
    console.log('[AI RUN DEBUG] (2) unwrap 后 → buildAiRunDebugFields 输入:', payload)
    const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null
    const p = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null
    console.log('[AI RUN DEBUG] (3) harnessDebug 在 raw 顶层?', !!(r && 'harnessDebug' in r))
    console.log('[AI RUN DEBUG] (4) harnessDebug 在 payload 顶层?', !!(p && 'harnessDebug' in p))
  }
  return { httpStatus: res.status, raw, payload }
}
