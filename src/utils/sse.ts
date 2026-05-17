/**
 * AI Run SSE（GET …/ai/runs/{id}/events）
 *
 * 后端按 SSE 规范发送 **命名事件**（每帧含 `event: run_started` / `event: answer_delta` 等）。
 * 浏览器原生 EventSource 的 `onmessage` **只能收到未带 `event:` 的默认 message 帧**；
 * 命名事件必须通过 `addEventListener('answer_delta', …)` 等形式订阅，否则 UI 会收不到增量与结束信号。
 *
 * 说明见 docs/API_INTEGRATION.md（EventSource / 自解析与命名事件）。
 */
import type { AgentStepEvent } from '@/types/agent'
import type { AiPermissionDenied, AiAttachment } from '@/types/ai'
import type { CostDiagnosis } from '@/types/costDiagnosis'
import { apiBase, useMock } from '@/api/config'

export type SseHandlers = {
  onStep?: (event: AgentStepEvent) => void
  onDelta?: (text: string) => void
  onAttachment?: (attachment: AiAttachment) => void
  onCostDiagnosis?: (diagnosis: CostDiagnosis) => void
  /** `data.permissionDenied` 为 true 或对象且带范围/权限说明时触发 */
  onPermissionDenied?: (detail: AiPermissionDenied) => void
  /**
   * `answer_delta` 内 `data.resolvedQueryContextSummary` 的浅合并片段（与 GET harnessDebug 同源 summarize；
   * 需后端 `ai.harness.debug-context-enabled=true`）。
   */
  onResolvedQueryContextSummary?: (patch: Record<string, unknown>) => void
  onFinished?: () => void
  onError?: (error: unknown) => void
}

/** 与后端约定：GET {VITE_API_BASE}/ai/runs/{runId}/events */
export function aiRunEventsUrl(runId: number): string {
  const base = (apiBase || '/api').replace(/\/$/, '')
  return `${base}/ai/runs/${runId}/events`
}

function now(): string {
  return new Date().toISOString()
}

type SseFlat = {
  event?: string
  runId?: number
  timestamp?: string
  status?: string
  displayText?: string
  /** 少数载荷在信封根上带全文，与 data.text 并存 */
  text?: string
  agent?: string
  tool?: string
  data?: Record<string, unknown>
}

const NAMED_SSE_EVENTS = [
  'run_started',
  'agent_started',
  'agent_finished',
  'tool_started',
  'tool_finished',
  'review_started',
  'review_finished',
  'answer_delta',
  'run_finished',
  'error',
  'agent_observation',
] as const

/** 后端 run 生命周期状态 → 时间线节点状态（SSE 信封 `status`） */
function inferStepStatus(event: string, raw?: string): AgentStepEvent['status'] {
  const s = (raw ?? '').toLowerCase()
  if (event === 'error' || s === 'failed' || s === 'error') return 'failed'
  if (s === 'cancelled' || s === 'canceled') return 'cancelled'
  if (s === 'pending') return 'pending'
  if (s === 'running') return 'running'
  if (s === 'success' || s === 'completed' || s === 'succeeded') return 'success'
  if (event.endsWith('_finished')) return 'success'
  if (event.endsWith('_started')) return 'running'
  return 'success'
}

function mapFlatToStep(flat: SseFlat, event: string): AgentStepEvent {
  const known: AgentStepEvent['event'][] = [
    'run_started',
    'agent_started',
    'agent_finished',
    'tool_started',
    'tool_finished',
    'agent_observation',
    'review_started',
    'review_finished',
    'export_started',
    'export_finished',
    'run_finished',
    'error',
  ]
  const e = (known.includes(event as AgentStepEvent['event'])
    ? event
    : 'agent_observation') as AgentStepEvent['event']

  let display = flat.displayText ?? ''
  if (!display && flat.data && typeof flat.data === 'object') {
    const msg = flat.data.message
    if (typeof msg === 'string') display = msg
  }

  return {
    event: e,
    runId: Number(flat.runId ?? 0),
    agent: flat.agent,
    tool: flat.tool,
    displayText: display,
    status: inferStepStatus(event, flat.status),
    timestamp: flat.timestamp ?? now(),
  }
}

function recordFromUnknown(v: unknown): Record<string, unknown> | null {
  if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
    return v as Record<string, unknown>
  }
  return null
}

/** SSE answer_delta.data 上与 GET 对齐的调试摘要（驼峰/蛇形兼容） */
function extractResolvedQueryContextSummaryPatch(
  data: Record<string, unknown>,
): Record<string, unknown> | null {
  const raw = data.resolvedQueryContextSummary ?? data.resolved_query_context_summary
  return recordFromUnknown(raw)
}

/**
 * answer_delta 正文提取（联调契约）：
 * 1. 主路径：`data.text`
 * 2. 兼容兜底：`data.delta` → `data.chunk` → `data.content`
 * 3. `payload.text`（信封根）
 * 4. `displayText`（仅过程提示兜底，不作为主回答）
 */
function extractAnswerDeltaText(flat: SseFlat): string {
  const data = flat.data && typeof flat.data === 'object' ? flat.data : undefined
  if (data) {
    const primary = data.text
    if (typeof primary === 'string' && primary.length > 0) return primary
    const fallbacks = [data.delta, data.chunk, data.content] as unknown[]
    for (const x of fallbacks) {
      if (typeof x === 'string' && x.length > 0) return x
    }
  }
  if (typeof flat.text === 'string' && flat.text.length > 0) return flat.text
  return typeof flat.displayText === 'string' ? flat.displayText : ''
}

function parsePermissionDeniedFromData(data: Record<string, unknown>): AiPermissionDenied | null {
  const raw = data.permissionDenied
  if (raw === undefined || raw === null || raw === false) return null

  const take = (o: Record<string, unknown>, keys: string[]): string => {
    for (const k of keys) {
      const v = o[k]
      if (typeof v === 'string' && v.trim()) return v.trim()
    }
    return ''
  }

  const obj =
    raw !== null && typeof raw === 'object' && !(raw instanceof Array) ? (raw as Record<string, unknown>) : null

  let suggestedScope = obj ? take(obj, ['suggestedScope', 'suggested_scope', 'scope']) : ''
  let requiredPermission = obj ? take(obj, ['requiredPermission', 'required_permission', 'permission', 'permissions']) : ''

  if (raw === true) {
    if (!suggestedScope) suggestedScope = take(data, ['suggestedScope', 'suggested_scope', 'scope'])
    if (!requiredPermission)
      requiredPermission = take(data, ['requiredPermission', 'required_permission', 'permission'])
  }

  if (obj) {
    if (!suggestedScope) suggestedScope = take(data, ['suggestedScope', 'suggested_scope'])
    if (!requiredPermission)
      requiredPermission = take(data, ['requiredPermission', 'required_permission', 'permissions'])
  }

  /** 必须为 true / 或非空对象；纯 true 且无文案也展示通用提示框 */
  if (raw !== true && !obj) return null

  return { suggestedScope, requiredPermission }
}

function emitPermissionDeniedFromFlat(flat: SseFlat, handlers: SseHandlers): void {
  const data = flat.data
  if (!data || typeof data !== 'object') return
  const parsed = parsePermissionDeniedFromData(data as Record<string, unknown>)
  if (parsed) handlers.onPermissionDenied?.(parsed)
}

function parseCostDiagnosis(raw: unknown): CostDiagnosis | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  return {
    agentName: typeof o.agentName === 'string' ? o.agentName : String(o.agentName ?? ''),
    summary: typeof o.summary === 'string' ? o.summary : String(o.summary ?? ''),
    riskLevel: typeof o.riskLevel === 'string' ? o.riskLevel : String(o.riskLevel ?? ''),
    keyMetrics: Array.isArray(o.keyMetrics)
      ? (o.keyMetrics as unknown[]).map((m) => {
          if (!m || typeof m !== 'object') return { name: '', value: '' }
          const x = m as Record<string, unknown>
          return {
            name: String(x.name ?? ''),
            value: (x.value as string | number) ?? '',
            unit: x.unit !== undefined ? String(x.unit) : undefined,
          }
        })
      : [],
    findings: Array.isArray(o.findings) ? (o.findings as unknown[]).map((x) => String(x)) : [],
    recommendations: Array.isArray(o.recommendations)
      ? (o.recommendations as unknown[]).map((x) => String(x))
      : [],
    needMoreData: Boolean(o.needMoreData),
    questions: Array.isArray(o.questions) ? (o.questions as unknown[]).map((x) => String(x)) : [],
  }
}

function handleFlatEnvelope(flat: SseFlat, fallbackEvent: string, handlers: SseHandlers): void {
  let ev = typeof flat.event === 'string' && flat.event ? flat.event : ''
  if (!ev && fallbackEvent && fallbackEvent !== 'message') ev = fallbackEvent
  if (!ev) return

  emitPermissionDeniedFromFlat(flat, handlers)

  if (ev === 'answer_delta') {
    const dataObj =
      flat.data && typeof flat.data === 'object' ? (flat.data as Record<string, unknown>) : undefined
    const denied = !!(dataObj && parsePermissionDeniedFromData(dataObj))

    if (dataObj && !denied) {
      const summaryPatch = extractResolvedQueryContextSummaryPatch(dataObj)
      if (summaryPatch && Object.keys(summaryPatch).length > 0) {
        handlers.onResolvedQueryContextSummary?.(summaryPatch)
      }
    }

    const chunk = extractAnswerDeltaText(flat)
    if (chunk) handlers.onDelta?.(chunk)

    const cd = flat.data?.costDiagnosis
    if (!denied && cd !== undefined) {
      const parsed = parseCostDiagnosis(cd)
      if (parsed) handlers.onCostDiagnosis?.(parsed)
    }
    return
  }

  if (ev === 'run_finished') {
    handlers.onStep?.(mapFlatToStep(flat, ev))
    handlers.onFinished?.()
    return
  }

  if (ev === 'error') {
    handlers.onStep?.(mapFlatToStep(flat, 'error'))
    handlers.onError?.(new Error(flat.displayText || 'SSE error'))
    return
  }

  handlers.onStep?.(mapFlatToStep(flat, ev))
}

function simulateSse(runId: number, handlers: SseHandlers): { close: () => void } {
  let closed = false
  const timeouts: ReturnType<typeof setTimeout>[] = []
  let streamIntervalId: ReturnType<typeof setInterval> | undefined

  const schedule = (delay: number, fn: () => void) => {
    timeouts.push(
      setTimeout(() => {
        if (!closed) fn()
      }, delay),
    )
  }

  const steps: AgentStepEvent[] = [
    {
      event: 'run_started',
      runId,
      displayText: '开始处理本次请求',
      status: 'success',
      timestamp: now(),
    },
    {
      event: 'agent_started',
      runId,
      agent: 'planner',
      displayText: '已识别问题类型：经营分析',
      status: 'success',
      timestamp: now(),
    },
    {
      event: 'tool_started',
      runId,
      tool: 'query_revenue',
      displayText: '正在读取营业额数据',
      status: 'running',
      timestamp: now(),
    },
    {
      event: 'tool_finished',
      runId,
      tool: 'query_revenue',
      displayText: '已读取营业额数据',
      status: 'success',
      timestamp: now(),
    },
    {
      event: 'agent_observation',
      runId,
      displayText: '华北区本月成本率异常门店 3 家',
      status: 'success',
      timestamp: now(),
    },
    {
      event: 'review_started',
      runId,
      displayText: '正在审核回答质量',
      status: 'running',
      timestamp: now(),
    },
    {
      event: 'review_finished',
      runId,
      displayText: '审核完成',
      status: 'success',
      timestamp: now(),
    },
    {
      event: 'run_finished',
      runId,
      displayText: '完成',
      status: 'success',
      timestamp: now(),
    },
  ]

  let acc = 0
  for (const step of steps) {
    schedule(acc, () => handlers.onStep?.(step))
    acc += 380
  }

  const reply =
    '根据当前筛选范围，建议优先核查 **通州店草鱼损耗** 与 **回龙观店牛肉采购价**。\n\n（Mock 流式输出）'
  let i = 0
  schedule(acc + 120, () => {
    streamIntervalId = setInterval(() => {
      if (closed) {
        if (streamIntervalId) clearInterval(streamIntervalId)
        return
      }
      if (i < reply.length) {
        handlers.onDelta?.(reply[i] ?? '')
        i += 1
      } else {
        if (streamIntervalId) clearInterval(streamIntervalId)
        handlers.onAttachment?.({
          name: '华北区成本简析（Mock）.pdf',
          type: 'PDF',
          url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
          exportRecordId: 1,
        })
        handlers.onFinished?.()
      }
    }, 40)
  })

  return {
    close: () => {
      closed = true
      timeouts.forEach(clearTimeout)
      if (streamIntervalId) clearInterval(streamIntervalId)
    },
  }
}

export function connectAiSse(runId: number, handlers: SseHandlers): { close: () => void } {
  if (useMock) {
    return simulateSse(runId, handlers)
  }

  const url = aiRunEventsUrl(runId)
  const es = new EventSource(url, { withCredentials: true })

  const onData = (eventName: string, dataStr: string) => {
    let flat: SseFlat
    try {
      flat = JSON.parse(dataStr.trim()) as SseFlat
    } catch (e) {
      // 单帧损坏不应清空整场 UI；继续读后续 SSE 帧
      console.warn('[AI SSE] skip frame (invalid JSON)', { eventName, e })
      return
    }
    const fallback = eventName === 'message' ? '' : eventName
    handleFlatEnvelope(flat, fallback, handlers)
  }

  // 无名事件帧（若网关剥掉 event: 行）可走 onmessage；仍依赖 JSON 内 `event` 字段由 handleFlatEnvelope 解析
  es.onmessage = (ev) => onData('message', ev.data)
  for (const name of NAMED_SSE_EVENTS) {
    es.addEventListener(
      name,
      (ev) => {
        const m = ev as MessageEvent
        if (typeof m.data === 'string') onData(name, m.data)
      },
      false,
    )
  }

  // 浏览器 EventSource 在连接/重连过程中也会触发 error；此处若通知上层会误调 POST /stop 取消 run。
  // 业务层错误应通过 SSE 命名事件 `error` 的 JSON 载荷（见 handleFlatEnvelope）处理。
  es.onerror = () => {
    /* intentionally empty: let native EventSource retry; do not es.close() here */
  }

  return {
    close: () => es.close(),
  }
}
