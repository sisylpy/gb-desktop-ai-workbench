import type { AiRunDebugFields } from '@/types/ai'

function asRecord(v: unknown): Record<string, unknown> | null {
  if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
    return v as Record<string, unknown>
  }
  if (typeof v === 'string') {
    const t = v.trim()
    if (t.startsWith('{') || t.startsWith('[')) {
      try {
        const p = JSON.parse(t) as unknown
        return asRecord(p)
      } catch {
        return null
      }
    }
  }
  return null
}

/**
 * JSON 对象串 → Record（排除数组）。
 * `@see` coerce 链路优先用本函数处理 `"{ \"type\":\"...\" }"` 形态。
 */
export function asRecordMaybeJson(value: unknown): Record<string, unknown> | undefined {
  if (value === undefined || value === null) return undefined
  if (typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value) as unknown
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>
      }
    } catch {
      return undefined
    }
  }
  return undefined
}

/** 是否展示 AI Run 调试区：开发环境默认开启；生产环境须设 VITE_AI_RUN_DEBUG=true（不依赖正式用户） */
export function showAiRunDebugPanel(): boolean {
  return import.meta.env.DEV || import.meta.env.VITE_AI_RUN_DEBUG === 'true'
}

export function formatAiRunDebugValue(v: unknown): string {
  if (v === undefined || v === null || v === '') return '未返回'
  if (typeof v === 'number' && Number.isNaN(v)) return '未返回'
  if (typeof v === 'string' && v.trim().toLowerCase() === 'undefined') return '未返回'
  try {
    if (Array.isArray(v)) return JSON.stringify(v)
    if (typeof v === 'object') return JSON.stringify(v)
    return String(v)
  } catch {
    return '未返回'
  }
}

function shouldLogRunDebugTrace(): boolean {
  return import.meta.env.DEV || import.meta.env.VITE_AI_RUN_DEBUG === 'true'
}

/** 后端调试摘要常见路径：harnessDebug.resolvedQueryContextSummary（对象内为扁平或可 pick 的字段） */
function resolvedSummaryFromHarness(
  harness: Record<string, unknown> | null,
): Record<string, unknown> | null {
  if (!harness) return null
  const a = harness.resolvedQueryContextSummary
  const b = harness.resolved_query_context_summary
  return asRecord(a) ?? asRecord(b) ?? null
}

function resolvedSummaryTopLevel(root: Record<string, unknown>): Record<string, unknown> | null {
  return (
    asRecord(root.resolvedQueryContextSummary) ??
    asRecord(root.resolved_query_context_summary) ??
    null
  )
}

export function mergeRunDetailBuckets(detail: unknown): Record<string, unknown> {
  const r = asRecord(detail) ?? {}
  const resolved = asRecord(r.resolvedQueryContext)
  const debug = asRecord(r.debug)
  const harness = asRecord(r.harnessDebug)
  const runDbg = asRecord(r.runDebug)
  const topSummary = resolvedSummaryTopLevel(r)
  const harnessSummary = resolvedSummaryFromHarness(harness)
  return {
    ...r,
    ...debug,
    ...harness,
    ...runDbg,
    ...resolved,
    ...topSummary,
    ...harnessSummary,
  }
}

/**
 * 与 harness summary 互补：常见挂在 `data` / 根 / `runState` 上。
 * 顺序：`payload.data` → 根 → `payload.data.runState`
 */
export function pickRevenueAnswerPlanFromEnvelope(payload: unknown): unknown {
  const r = asRecord(payload)
  if (!r) return undefined
  const data = asRecord(r.data)
  const runState = data ? asRecord(data.runState ?? data.run_state) : null
  const a = data ? pickMerged(data, 'revenueAnswerPlan', 'revenue_answer_plan') : undefined
  const b = pickMerged(r, 'revenueAnswerPlan', 'revenue_answer_plan')
  const c = runState ? pickMerged(runState, 'revenueAnswerPlan', 'revenue_answer_plan') : undefined
  return a ?? b ?? c
}

export function pickDiagnosisPlanFromEnvelope(payload: unknown): unknown {
  const r = asRecord(payload)
  if (!r) return undefined
  const data = asRecord(r.data)
  const runState = data ? asRecord(data.runState ?? data.run_state) : null
  const a = data ? pickMerged(data, 'diagnosisPlan', 'diagnosis_plan') : undefined
  const b = pickMerged(r, 'diagnosisPlan', 'diagnosis_plan')
  const c = runState ? pickMerged(runState, 'diagnosisPlan', 'diagnosis_plan') : undefined
  return a ?? b ?? c
}

function pickMerged(merged: Record<string, unknown>, camel: string, snake: string): unknown {
  if (Object.prototype.hasOwnProperty.call(merged, camel) && merged[camel] !== undefined) {
    return merged[camel]
  }
  if (Object.prototype.hasOwnProperty.call(merged, snake) && merged[snake] !== undefined) {
    return merged[snake]
  }
  return undefined
}

function normLogicalKey(key: string): string {
  return key.replace(/[_\s-]/g, '').toLowerCase()
}

export type AnswerPlanSemanticKey =
  | 'type'
  | 'sortKey'
  | 'sortDirection'
  | 'focusRows'
  | 'secondaryRows'
  | 'debug'

/** 驼峰/snake + 等价键（菜品 planType；采购 / 出库顶层 *AnswerPlanType 等） */
const PLAN_FIELD_SYNONYMS: Record<AnswerPlanSemanticKey, readonly (readonly [string, string])[]> = {
  type: [
    ['type', 'type'],
    ['planType', 'plan_type'],
    ['purchaseAnswerPlanType', 'purchase_answer_plan_type'],
    ['stockReduceAnswerPlanType', 'stock_reduce_answer_plan_type'],
    ['revenueAnswerPlanType', 'revenue_answer_plan_type'],
  ],
  sortKey: [
    ['sortKey', 'sort_key'],
    ['purchaseAnswerPlanSortKey', 'purchase_answer_plan_sort_key'],
    ['stockReduceAnswerPlanSortKey', 'stock_reduce_answer_plan_sort_key'],
    ['revenueAnswerPlanSortKey', 'revenue_answer_plan_sort_key'],
  ],
  sortDirection: [
    ['sortDirection', 'sort_direction'],
    ['purchaseAnswerPlanSortDirection', 'purchase_answer_plan_sort_direction'],
    ['stockReduceAnswerPlanSortDirection', 'stock_reduce_answer_plan_sort_direction'],
    ['revenueAnswerPlanSortDirection', 'revenue_answer_plan_sort_direction'],
  ],
  focusRows: [
    ['focusRows', 'focus_rows'],
    ['purchaseAnswerPlanFocusRows', 'purchase_answer_plan_focus_rows'],
    ['stockReduceAnswerPlanFocusRows', 'stock_reduce_answer_plan_focus_rows'],
    ['revenueAnswerPlanFocusRows', 'revenue_answer_plan_focus_rows'],
  ],
  secondaryRows: [
    ['secondaryRows', 'secondary_rows'],
    ['purchaseAnswerPlanSecondaryRows', 'purchase_answer_plan_secondary_rows'],
    ['stockReduceAnswerPlanSecondaryRows', 'stock_reduce_answer_plan_secondary_rows'],
    ['revenueAnswerPlanSecondaryRows', 'revenue_answer_plan_secondary_rows'],
  ],
  debug: [
    ['debug', 'debug'],
    ['purchaseAnswerPlanDebug', 'purchase_answer_plan_debug'],
    ['stockReduceAnswerPlanDebug', 'stock_reduce_answer_plan_debug'],
    ['revenueAnswerPlanDebug', 'revenue_answer_plan_debug'],
  ],
}

function pickMergedPairs(
  plan: Record<string, unknown>,
  pairs: readonly (readonly [string, string])[],
): unknown {
  const triedNorm = new Set<string>()
  for (const [camel, snake] of pairs) {
    const v = pickMerged(plan, camel, snake)
    if (v !== undefined && v !== null) return v
    triedNorm.add(normLogicalKey(camel))
    triedNorm.add(normLogicalKey(snake))
  }
  for (const key of Object.keys(plan)) {
    if (triedNorm.has(normLogicalKey(key))) return plan[key]
  }
  return undefined
}

export function pickAnswerPlanSemantic(plan: Record<string, unknown>, field: AnswerPlanSemanticKey): unknown {
  const top = pickMergedPairs(plan, PLAN_FIELD_SYNONYMS[field])
  if (top !== undefined && top !== null) return top
  const dbg = asRecord(plan.debug)
  if (dbg) return pickMergedPairs(dbg, PLAN_FIELD_SYNONYMS[field])
  return undefined
}

/** VO 上出现以上任一扁平键时视为已拆开，避免把无关 `data{}` 当信封误合并 */
function answerPlanLooksLikeLeaf(p: Record<string, unknown>): boolean {
  const leafIds = new Set([
    'type',
    'plantype',
    'sortkey',
    'sortdirection',
    'focusrows',
    'secondaryrows',
    'debug',
    'purchaseanswerplantype',
    'purchaseanswerplansortkey',
    'purchaseanswerplansortdirection',
    'purchaseanswerplanfocusrows',
    'purchaseanswerplansecondaryrows',
    'purchaseanswerplandebug',
    'stockreduceanswerplantype',
    'stockreduceanswerplansortkey',
    'stockreduceanswerplansortdirection',
    'stockreduceanswerplanfocusrows',
    'stockreduceanswerplansecondaryrows',
    'stockreduceanswerplandebug',
    'revenueanswerplantype',
    'revenueanswerplansortkey',
    'revenueanswerplansortdirection',
    'revenueanswerplanfocusrows',
    'revenueanswerplansecondaryrows',
    'revenueanswerplandebug',
  ])
  return Object.keys(p).some((k) => leafIds.has(normLogicalKey(k)))
}

function answerPlanParseOk(plan: Record<string, unknown> | null): boolean {
  return !!(plan && answerPlanLooksLikeLeaf(plan))
}

/** sse / merged / harnessDebug.resolvedQueryContextSummary / SSE 嵌套 summary 等容器中寻找 AnswerPlan 相关字段 */
export function dishProfitCandidateContainers(
  merged: Record<string, unknown>,
  sseSummary?: Record<string, unknown> | null,
): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = []
  const pushBag = (v: unknown) => {
    const bag = asRecordMaybeJson(v) ?? asRecord(v ?? undefined)
    if (bag) out.push(bag)
  }

  pushBag(merged)

  /** GET 根上仍挂着嵌套 summary 对象时单独扫一层（出库 stockReduce* 常见于此） */
  const mergedNestedSummary =
    asRecordMaybeJson(merged.resolvedQueryContextSummary ?? merged.resolved_query_context_summary) ??
    asRecord(merged.resolvedQueryContextSummary ?? merged.resolved_query_context_summary)
  if (mergedNestedSummary) pushBag(mergedNestedSummary)

  /** harnessDebug.resolvedQueryContextSummary：扁平字段不在 harness 根层时在内涵盖 */
  const harness = asRecord(merged.harnessDebug ?? merged.harness_debug)
  if (harness) {
    const harnessInner = resolvedSummaryFromHarness(harness)
    if (harnessInner) pushBag(harnessInner)
    pushBag(harness)
  }

  /** SSE：patch 常为扁平 summary；少数帧外层仍包 resolvedQueryContextSummary */
  if (sseSummary !== undefined && sseSummary !== null && typeof sseSummary === 'object') {
    const sse = sseSummary as Record<string, unknown>
    const sseNestedSummary =
      asRecordMaybeJson(sse.resolvedQueryContextSummary ?? sse.resolved_query_context_summary) ??
      asRecord(sse.resolvedQueryContextSummary ?? sse.resolved_query_context_summary)
    if (sseNestedSummary) pushBag(sseNestedSummary)
    pushBag(sse)
  }

  pushBag(merged.debug)

  return out
}

export function extractDishProfitAnswerPlanPayload(
  merged: Record<string, unknown>,
  sseSummary?: Record<string, unknown> | null,
): unknown {
  for (const c of dishProfitCandidateContainers(merged, sseSummary)) {
    const x = pickMerged(c, 'dishProfitAnswerPlan', 'dish_profit_answer_plan')
    if (x !== undefined) return x
  }
  return undefined
}

export function extractDishProfitAnswerPlanPresent(
  merged: Record<string, unknown>,
  sseSummary?: Record<string, unknown> | null,
): unknown {
  for (const c of dishProfitCandidateContainers(merged, sseSummary)) {
    const x = pickMerged(c, 'dishProfitAnswerPlanPresent', 'dish_profit_answer_plan_present')
    if (x !== undefined) return x
  }
  return undefined
}

const PURCHASE_ANSWER_PLAN_FLAT_KEYS: readonly (readonly [string, string])[] = [
  ['purchaseAnswerPlanType', 'purchase_answer_plan_type'],
  ['purchaseAnswerPlanSortKey', 'purchase_answer_plan_sort_key'],
  ['purchaseAnswerPlanSortDirection', 'purchase_answer_plan_sort_direction'],
  ['purchaseAnswerPlanFocusRows', 'purchase_answer_plan_focus_rows'],
  ['purchaseAnswerPlanSecondaryRows', 'purchase_answer_plan_secondary_rows'],
  ['purchaseAnswerPlanDebug', 'purchase_answer_plan_debug'],
]

export function gatherPurchaseAnswerPlanFlattened(containers: Record<string, unknown>[]): Record<string, unknown> {
  const acc: Record<string, unknown> = {}
  for (const bag of containers) {
    for (const [cam, snake] of PURCHASE_ANSWER_PLAN_FLAT_KEYS) {
      if (Object.prototype.hasOwnProperty.call(acc, cam)) continue
      const v = pickMerged(bag, cam, snake)
      if (v !== undefined) acc[cam] = v
    }
  }
  return acc
}

export function extractPurchaseAnswerPlanPayload(
  merged: Record<string, unknown>,
  sseSummary?: Record<string, unknown> | null,
): unknown {
  for (const c of dishProfitCandidateContainers(merged, sseSummary)) {
    const x = pickMerged(c, 'purchaseAnswerPlan', 'purchase_answer_plan')
    if (x !== undefined) return x
  }
  return undefined
}

export function extractPurchaseAnswerPlanPresent(
  merged: Record<string, unknown>,
  sseSummary?: Record<string, unknown> | null,
): unknown {
  for (const c of dishProfitCandidateContainers(merged, sseSummary)) {
    const x = pickMerged(c, 'purchaseAnswerPlanPresent', 'purchase_answer_plan_present')
    if (x !== undefined) return x
  }
  return undefined
}

const STOCK_REDUCE_ANSWER_PLAN_FLAT_KEYS: readonly (readonly [string, string])[] = [
  ['stockReduceAnswerPlanType', 'stock_reduce_answer_plan_type'],
  ['stockReduceAnswerPlanSortKey', 'stock_reduce_answer_plan_sort_key'],
  ['stockReduceAnswerPlanSortDirection', 'stock_reduce_answer_plan_sort_direction'],
  ['stockReduceAnswerPlanFocusRows', 'stock_reduce_answer_plan_focus_rows'],
  ['stockReduceAnswerPlanSecondaryRows', 'stock_reduce_answer_plan_secondary_rows'],
  ['stockReduceAnswerPlanDebug', 'stock_reduce_answer_plan_debug'],
]

export function gatherStockReduceAnswerPlanFlattened(
  containers: Record<string, unknown>[],
): Record<string, unknown> {
  const acc: Record<string, unknown> = {}
  for (const bag of containers) {
    for (const [cam, snake] of STOCK_REDUCE_ANSWER_PLAN_FLAT_KEYS) {
      if (Object.prototype.hasOwnProperty.call(acc, cam)) continue
      const v = pickMerged(bag, cam, snake)
      if (v !== undefined) acc[cam] = v
    }
  }
  return acc
}

export function extractStockReduceAnswerPlanPayload(
  merged: Record<string, unknown>,
  sseSummary?: Record<string, unknown> | null,
): unknown {
  for (const c of dishProfitCandidateContainers(merged, sseSummary)) {
    const x = pickMerged(c, 'stockReduceAnswerPlan', 'stock_reduce_answer_plan')
    if (x !== undefined) return x
  }
  return undefined
}

export function extractStockReduceAnswerPlanPresent(
  merged: Record<string, unknown>,
  sseSummary?: Record<string, unknown> | null,
): unknown {
  for (const c of dishProfitCandidateContainers(merged, sseSummary)) {
    const x = pickMerged(c, 'stockReduceAnswerPlanPresent', 'stock_reduce_answer_plan_present')
    if (x !== undefined) return x
  }
  return undefined
}

const REVENUE_ANSWER_PLAN_FLAT_KEYS: readonly (readonly [string, string])[] = [
  ['revenueAnswerPlanType', 'revenue_answer_plan_type'],
  ['revenueAnswerPlanSortKey', 'revenue_answer_plan_sort_key'],
  ['revenueAnswerPlanSortDirection', 'revenue_answer_plan_sort_direction'],
  ['revenueAnswerPlanFocusRows', 'revenue_answer_plan_focus_rows'],
  ['revenueAnswerPlanSecondaryRows', 'revenue_answer_plan_secondary_rows'],
  ['revenueAnswerPlanDebug', 'revenue_answer_plan_debug'],
]

export function gatherRevenueAnswerPlanFlattened(
  containers: Record<string, unknown>[],
): Record<string, unknown> {
  const acc: Record<string, unknown> = {}
  for (const bag of containers) {
    for (const [cam, snake] of REVENUE_ANSWER_PLAN_FLAT_KEYS) {
      if (Object.prototype.hasOwnProperty.call(acc, cam)) continue
      const v = pickMerged(bag, cam, snake)
      if (v !== undefined) acc[cam] = v
    }
  }
  return acc
}

export function extractRevenueAnswerPlanPayload(
  merged: Record<string, unknown>,
  sseSummary?: Record<string, unknown> | null,
): unknown {
  for (const c of dishProfitCandidateContainers(merged, sseSummary)) {
    const x = pickMerged(c, 'revenueAnswerPlan', 'revenue_answer_plan')
    if (x !== undefined) return x
  }
  return undefined
}

export function extractRevenueAnswerPlanPresent(
  merged: Record<string, unknown>,
  sseSummary?: Record<string, unknown> | null,
): unknown {
  for (const c of dishProfitCandidateContainers(merged, sseSummary)) {
    const x = pickMerged(c, 'revenueAnswerPlanPresent', 'revenue_answer_plan_present')
    if (x !== undefined) return x
  }
  return undefined
}

export function extractActiveAnswerPlanPayload(
  merged: Record<string, unknown>,
  sseSummary?: Record<string, unknown> | null,
): unknown {
  for (const c of dishProfitCandidateContainers(merged, sseSummary)) {
    const x = pickMerged(c, 'activeAnswerPlan', 'active_answer_plan')
    if (x !== undefined) return x
  }
  return undefined
}

export function extractActiveAnswerPlanPresent(
  merged: Record<string, unknown>,
  sseSummary?: Record<string, unknown> | null,
): unknown {
  for (const c of dishProfitCandidateContainers(merged, sseSummary)) {
    const x = pickMerged(c, 'activeAnswerPlanPresent', 'active_answer_plan_present')
    if (x !== undefined) return x
  }
  return undefined
}

export function extractDiagnosisPlanPayload(
  merged: Record<string, unknown>,
  sseSummary?: Record<string, unknown> | null,
): unknown {
  for (const c of dishProfitCandidateContainers(merged, sseSummary)) {
    const x = pickMerged(c, 'diagnosisPlan', 'diagnosis_plan')
    if (x !== undefined) return x
  }
  return undefined
}

export function extractDiagnosisPlanPresent(
  merged: Record<string, unknown>,
  sseSummary?: Record<string, unknown> | null,
): unknown {
  for (const c of dishProfitCandidateContainers(merged, sseSummary)) {
    const x = pickMerged(c, 'diagnosisPlanPresent', 'diagnosis_plan_present')
    if (x !== undefined) return x
  }
  return undefined
}

/** Harness 顶层/ summary 下发的 diagnosisPlanType（与 JSON 体内的 type 区分开） */
export function extractDiagnosisPlanTypeFlattened(
  merged: Record<string, unknown>,
  sseSummary?: Record<string, unknown> | null,
): unknown {
  for (const c of dishProfitCandidateContainers(merged, sseSummary)) {
    const x = pickMerged(c, 'diagnosisPlanType', 'diagnosis_plan_type')
    if (x !== undefined) return x
  }
  return undefined
}

export function extractAnswerPlanPayload(
  merged: Record<string, unknown>,
  sseSummary?: Record<string, unknown> | null,
): unknown {
  for (const c of dishProfitCandidateContainers(merged, sseSummary)) {
    const x = pickMerged(c, 'answerPlan', 'answer_plan')
    if (x !== undefined) return x
  }
  return undefined
}

export function extractAnswerPlanPresent(
  merged: Record<string, unknown>,
  sseSummary?: Record<string, unknown> | null,
): unknown {
  for (const c of dishProfitCandidateContainers(merged, sseSummary)) {
    const x = pickMerged(c, 'answerPlanPresent', 'answer_plan_present')
    if (x !== undefined) return x
  }
  return undefined
}

function normalizePresentKnown(v: unknown): boolean | undefined {
  if (v === true || v === 'true') return true
  if (v === false || v === 'false') return false
  return undefined
}

function dishProfitAnswerPlanPresentLine(v: unknown): string {
  const k = normalizePresentKnown(v)
  if (k === true) return 'present: true'
  if (k === false) return 'present: false'
  if (v === undefined) return 'present: （未返回）'
  return `present: ${formatAiRunDebugValue(v)}`
}

/**
 * 新版 Harness DiagnosisPlan：仅 JSON 解析与普通 Record，
 * **禁止** `coerceDishProfitAnswerPlanObject`（会与旧 Business / AnswerPlan VO 语义混淆）。
 */
function asHarnessDiagnosisPlanBody(raw: unknown): Record<string, unknown> | null {
  if (raw === undefined || raw === null) return null
  if (typeof raw === 'string') {
    const t = raw.trim()
    if (t.startsWith('{') || t.startsWith('[')) {
      try {
        const p = JSON.parse(t) as unknown
        const o = asRecordMaybeJson(p) ?? asRecord(p)
        if (o && !Array.isArray(p)) return o as Record<string, unknown>
        if (Array.isArray(p) && p.length === 1) return asHarnessDiagnosisPlanBody(p[0])
        return null
      } catch {
        return null
      }
    }
    return null
  }
  if (Array.isArray(raw)) return raw.length === 1 ? asHarnessDiagnosisPlanBody(raw[0]) : null
  return (
    asRecordMaybeJson(raw) ??
    asRecord(raw) ??
    (typeof raw === 'object' && raw !== null && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : null)
  )
}

function formatHarnessPlanSourceDisplay(
  merged: Record<string, unknown>,
  sseSummary: Record<string, unknown> | null | undefined,
): string {
  for (const c of dishProfitCandidateContainers(merged, sseSummary ?? null)) {
    const x = pickMerged(c, 'planSource', 'plan_source')
    if (x !== undefined && x !== null) return formatAiRunDebugValue(x)
  }
  return formatAiRunDebugValue(undefined)
}

function buildRevenueAnswerPlanStandaloneFields(
  merged: Record<string, unknown>,
  sseSummary: Record<string, unknown> | null | undefined,
  envelopeDetail: unknown | null | undefined,
  containers: Record<string, unknown>[],
): {
  revenueAnswerPlanPlanSource: string
  revenueAnswerPlanPresentDisplay: string
  revenueAnswerPlanType: string
  revenueAnswerPlanSortKey: string
  revenueAnswerPlanSortDirection: string
  revenueAnswerPlanRevenueChannel: string
  revenueAnswerPlanFocusRows: string
  revenueAnswerPlanSecondaryRows: string
  revenueAnswerPlanDebug: string
} {
  const fromEnv =
    envelopeDetail !== undefined && envelopeDetail !== null
      ? pickRevenueAnswerPlanFromEnvelope(envelopeDetail)
      : undefined
  const fromMerged = extractRevenueAnswerPlanPayload(merged, sseSummary)
  const raw = fromEnv ?? fromMerged

  const flat = gatherRevenueAnswerPlanFlattened(containers)
  const presentMerged = extractRevenueAnswerPlanPresent(merged, sseSummary)
  let effPresent: unknown = presentMerged
  if (normalizePresentKnown(effPresent) === undefined && raw !== undefined && raw !== null) {
    effPresent = true
  }

  const hasAnySemantics =
    (raw !== undefined && raw !== null) ||
    normalizePresentKnown(presentMerged) !== undefined ||
    Object.keys(flat).length > 0

  if (!hasAnySemantics) {
    const empty = formatAiRunDebugValue(undefined)
    return {
      revenueAnswerPlanPlanSource: 'revenueAnswerPlan',
      revenueAnswerPlanPresentDisplay: dishProfitAnswerPlanPresentLine(undefined),
      revenueAnswerPlanType: empty,
      revenueAnswerPlanSortKey: empty,
      revenueAnswerPlanSortDirection: empty,
      revenueAnswerPlanRevenueChannel: empty,
      revenueAnswerPlanFocusRows: empty,
      revenueAnswerPlanSecondaryRows: empty,
      revenueAnswerPlanDebug: empty,
    }
  }

  const coerced = coerceDishProfitAnswerPlanObject(raw ?? undefined)
  const mergedPlan: Record<string, unknown> = { ...flat, ...(coerced ?? {}) }
  const ty =
    pickAnswerPlanSemantic(mergedPlan, 'type') ?? pickMerged(mergedPlan, 'planType', 'plan_type')

  return {
    revenueAnswerPlanPlanSource: 'revenueAnswerPlan',
    revenueAnswerPlanPresentDisplay: dishProfitAnswerPlanPresentLine(effPresent),
    revenueAnswerPlanType: formatAiRunDebugValue(ty),
    revenueAnswerPlanSortKey: formatAiRunDebugValue(pickAnswerPlanSemantic(mergedPlan, 'sortKey')),
    revenueAnswerPlanSortDirection: formatAiRunDebugValue(
      pickAnswerPlanSemantic(mergedPlan, 'sortDirection'),
    ),
    revenueAnswerPlanRevenueChannel: formatAiRunDebugValue(
      pickMerged(mergedPlan, 'revenueChannel', 'revenue_channel'),
    ),
    revenueAnswerPlanFocusRows: formatAiRunDebugValue(
      pickAnswerPlanSemantic(mergedPlan, 'focusRows'),
    ),
    revenueAnswerPlanSecondaryRows: formatAiRunDebugValue(
      pickAnswerPlanSemantic(mergedPlan, 'secondaryRows'),
    ),
    revenueAnswerPlanDebug: formatAiRunDebugValue(pickAnswerPlanSemantic(mergedPlan, 'debug')),
  }
}

function buildDiagnosisPlanStandaloneFields(
  merged: Record<string, unknown>,
  sseSummary: Record<string, unknown> | null | undefined,
  envelopeDetail: unknown | null | undefined,
): {
  diagnosisPlanNotReturned: boolean
  diagnosisPlanPresentDisplay: string
  diagnosisPlanFlatTypeDisplay: string
  diagnosisPlanType: string
  diagnosisPlanDiagnosisLevel: string
  diagnosisPlanSummary: string
  diagnosisPlanFocusFindings: string
  diagnosisPlanEvidenceRows: string
  diagnosisPlanRiskRows: string
  diagnosisPlanActionSuggestions: string
  diagnosisPlanDebugConsumedAnswerPlans: string
  diagnosisPlanDebugMissingAnswerPlans: string
  diagnosisPlanDebugUndiagnosableReason: string
  diagnosisPlanDebugFallbackUsed: string
} {
  type DiagnosisDbg = {
    diagnosisPlanNotReturned: boolean
    diagnosisPlanPresentDisplay: string
    diagnosisPlanFlatTypeDisplay: string
    diagnosisPlanType: string
    diagnosisPlanDiagnosisLevel: string
    diagnosisPlanSummary: string
    diagnosisPlanFocusFindings: string
    diagnosisPlanEvidenceRows: string
    diagnosisPlanRiskRows: string
    diagnosisPlanActionSuggestions: string
    diagnosisPlanDebugConsumedAnswerPlans: string
    diagnosisPlanDebugMissingAnswerPlans: string
    diagnosisPlanDebugUndiagnosableReason: string
    diagnosisPlanDebugFallbackUsed: string
  }
  const emptyDiag = (): DiagnosisDbg => ({
    diagnosisPlanNotReturned: true,
    diagnosisPlanPresentDisplay: 'present: false',
    diagnosisPlanFlatTypeDisplay: formatAiRunDebugValue(undefined),
    diagnosisPlanType: formatAiRunDebugValue(undefined),
    diagnosisPlanDiagnosisLevel: formatAiRunDebugValue(undefined),
    diagnosisPlanSummary: formatAiRunDebugValue(undefined),
    diagnosisPlanFocusFindings: formatAiRunDebugValue(undefined),
    diagnosisPlanEvidenceRows: formatAiRunDebugValue(undefined),
    diagnosisPlanRiskRows: formatAiRunDebugValue(undefined),
    diagnosisPlanActionSuggestions: formatAiRunDebugValue(undefined),
    diagnosisPlanDebugConsumedAnswerPlans: formatAiRunDebugValue(undefined),
    diagnosisPlanDebugMissingAnswerPlans: formatAiRunDebugValue(undefined),
    diagnosisPlanDebugUndiagnosableReason: formatAiRunDebugValue(undefined),
    diagnosisPlanDebugFallbackUsed: formatAiRunDebugValue(undefined),
  })

  try {
    const flatDiagType = extractDiagnosisPlanTypeFlattened(merged, sseSummary)
    const presentMerged = extractDiagnosisPlanPresent(merged, sseSummary)
    const fromEnv =
      envelopeDetail !== undefined && envelopeDetail !== null
        ? pickDiagnosisPlanFromEnvelope(envelopeDetail)
        : undefined
    const fromMerged = extractDiagnosisPlanPayload(merged, sseSummary)
    const raw = fromEnv ?? fromMerged

    const hasBody = raw !== undefined && raw !== null && !(typeof raw === 'string' && raw.trim() === '')
    const hasFlatType =
      flatDiagType !== undefined &&
      flatDiagType !== null &&
      !(typeof flatDiagType === 'string' && flatDiagType.trim() === '')
    const hasPresentField = presentMerged !== undefined && presentMerged !== null
    const hasSignals = hasBody || hasFlatType || hasPresentField

    if (!hasSignals) return emptyDiag()

    const flatTypeStr = formatAiRunDebugValue(flatDiagType)
    let effPresent: unknown = presentMerged
    if (!hasPresentField && hasBody && normalizePresentKnown(effPresent) === undefined) effPresent = true

    const d = asHarnessDiagnosisPlanBody(hasBody ? raw : undefined)
    const emptyStr = formatAiRunDebugValue(undefined)
    const dbgBag = asRecordMaybeJson(d?.debug) ?? asRecord(d?.debug ?? undefined)

    const pickD = (camel: string, snake: string) =>
      d ? pickMerged(d, camel, snake) : undefined
    const pickDbg = (camel: string, snake: string) =>
      dbgBag ? pickMerged(dbgBag, camel, snake) : undefined

    if (!d || !hasBody) {
      return {
        diagnosisPlanNotReturned: false,
        diagnosisPlanPresentDisplay: dishProfitAnswerPlanPresentLine(effPresent),
        diagnosisPlanFlatTypeDisplay: flatTypeStr,
        diagnosisPlanType: emptyStr,
        diagnosisPlanDiagnosisLevel: emptyStr,
        diagnosisPlanSummary: emptyStr,
        diagnosisPlanFocusFindings: emptyStr,
        diagnosisPlanEvidenceRows: emptyStr,
        diagnosisPlanRiskRows: emptyStr,
        diagnosisPlanActionSuggestions: emptyStr,
        diagnosisPlanDebugConsumedAnswerPlans: emptyStr,
        diagnosisPlanDebugMissingAnswerPlans: emptyStr,
        diagnosisPlanDebugUndiagnosableReason: emptyStr,
        diagnosisPlanDebugFallbackUsed: emptyStr,
      }
    }

    return {
      diagnosisPlanNotReturned: false,
      diagnosisPlanPresentDisplay: dishProfitAnswerPlanPresentLine(effPresent),
      diagnosisPlanFlatTypeDisplay: flatTypeStr,
      diagnosisPlanType: formatAiRunDebugValue(
        pickD('type', 'type') ?? pickD('planType', 'plan_type'),
      ),
      diagnosisPlanDiagnosisLevel: formatAiRunDebugValue(
        pickD('diagnosisLevel', 'diagnosis_level'),
      ),
      diagnosisPlanSummary: formatAiRunDebugValue(pickD('summary', 'summary')),
      diagnosisPlanFocusFindings: formatAiRunDebugValue(
        pickD('focusFindings', 'focus_findings'),
      ),
      diagnosisPlanEvidenceRows: formatAiRunDebugValue(
        pickD('evidenceRows', 'evidence_rows'),
      ),
      diagnosisPlanRiskRows: formatAiRunDebugValue(pickD('riskRows', 'risk_rows')),
      diagnosisPlanActionSuggestions: formatAiRunDebugValue(
        pickD('actionSuggestions', 'action_suggestions'),
      ),
      diagnosisPlanDebugConsumedAnswerPlans: formatAiRunDebugValue(
        pickDbg('consumedAnswerPlans', 'consumed_answer_plans'),
      ),
      diagnosisPlanDebugMissingAnswerPlans: formatAiRunDebugValue(
        pickDbg('missingAnswerPlans', 'missing_answer_plans'),
      ),
      diagnosisPlanDebugUndiagnosableReason: formatAiRunDebugValue(
        pickDbg('undiagnosableReason', 'undiagnosable_reason'),
      ),
      diagnosisPlanDebugFallbackUsed: formatAiRunDebugValue(
        pickDbg('fallbackUsed', 'fallback_used'),
      ),
    }
  } catch {
    return emptyDiag()
  }
}

/** 后端可能 PascalCase / 蛇形 / JSON 串 / `[{vo}]` / 嵌套 answerPlan(plan,data) envelope */
export function coerceDishProfitAnswerPlanObject(raw: unknown): Record<string, unknown> | null {
  if (raw === undefined || raw === null) return null
  let cur: unknown = raw
  if (typeof cur === 'string') {
    const r = cur.trim()
    if (r.startsWith('{') || r.startsWith('[')) {
      try {
        cur = JSON.parse(r) as unknown
      } catch {
        return null
      }
    }
  }
  if (typeof cur === 'boolean' || typeof cur === 'number') return null
  if (Array.isArray(cur)) {
    if (cur.length !== 1) return null
    return coerceDishProfitAnswerPlanObject(cur[0])
  }
  const o =
    typeof cur === 'object' && !Array.isArray(cur) && cur !== null
      ? (cur as Record<string, unknown>)
      : asRecordMaybeJson(cur) ?? asRecord(cur ?? undefined)
  if (!o) return null

  const unwrapKeys = [
    'answerPlan',
    'answer_plan',
    'plan',
    'payload',
    'value',
    'body',
    'dto',
    'dishProfitAnswerPlan',
    'dish_profit_answer_plan',
    'purchaseAnswerPlan',
    'purchase_answer_plan',
    'stockReduceAnswerPlan',
    'stock_reduce_answer_plan',
    'revenueAnswerPlan',
    'revenue_answer_plan',
    /** 与其它字段语义冲突可能大，仅在内层长得像 AnswerPlan VO 时再展开 */
    'data',
  ]

  let flat: Record<string, unknown> = { ...o }

  for (let depth = 0; depth < 6; depth += 1) {
    if (answerPlanLooksLikeLeaf(flat)) break

    let advanced = false

    if (Object.keys(flat).length === 1) {
      const only = flat[Object.keys(flat)[0]]
      const inner = coerceDishProfitAnswerPlanObject(only)
      if (inner && answerPlanLooksLikeLeaf(inner)) {
        flat = { ...flat, ...inner }
        advanced = true
      }
    }

    for (const uk of unwrapKeys) {
      if (!Object.prototype.hasOwnProperty.call(flat, uk)) continue
      const inner = coerceDishProfitAnswerPlanObject(flat[uk])
      if (inner && answerPlanLooksLikeLeaf(inner)) {
        const { [uk]: _, ...rest } = flat
        flat = { ...rest, ...inner }
        advanced = true
        break
      }
    }

    if (!advanced) break
  }

  return flat
}

export function pickFromAnswerPlan(plan: Record<string, unknown>, camel: string, snake: string): unknown {
  const v = pickMerged(plan, camel, snake)
  if (v !== undefined && v !== null) return v
  if (camel.length > 0) {
    const pascal = camel.charAt(0).toUpperCase() + camel.slice(1)
    if (
      Object.prototype.hasOwnProperty.call(plan, pascal) &&
      plan[pascal] !== undefined &&
      plan[pascal] !== null
    ) {
      return plan[pascal]
    }
  }
  const tgt = normLogicalKey(snake.length > 0 ? snake.replace(/^_/, '') : camel)
  for (const key of Object.keys(plan)) {
    if (normLogicalKey(key) === tgt) return plan[key]
  }
  return undefined
}

function anyAnswerPlanSemantics(plan: Record<string, unknown>): boolean {
  for (const f of [
    'type',
    'sortKey',
    'sortDirection',
    'focusRows',
    'secondaryRows',
    'debug',
  ] as const) {
    const v = pickAnswerPlanSemantic(plan, f)
    if (v !== undefined && v !== null) return true
  }
  return false
}

function answerPlanBranchUsable(
  presentRaw: unknown,
  payloadRaw: unknown,
  flatOverlay: Record<string, unknown>,
): boolean {
  const tri = normalizePresentKnown(presentRaw)
  const flatHas = Object.keys(flatOverlay).length > 0
  const payloadHas = payloadRaw !== undefined && payloadRaw !== null
  const inactive = tri === false && !payloadHas && !flatHas
  return !inactive && (tri === true || payloadHas || flatHas)
}

/** effectivePathCode / intent 用于 AnswerPlan 调试槽位路由（避免跨链路残留字段误命中） */
function normEffectiveDebugToken(v: unknown): string {
  if (v === undefined || v === null) return ''
  return String(v).trim().toLowerCase().replace(/-/g, '_')
}

type AnswerPlanPathProfile =
  | 'stock_reduce'
  | 'revenue_overview'
  | 'purchase_overview'
  | 'dish_profit'
  | 'default'

function classifyAnswerPlanPathProfile(
  merged: Record<string, unknown>,
  sseSummary?: Record<string, unknown> | null,
): AnswerPlanPathProfile {
  const boxes = dishProfitCandidateContainers(merged, sseSummary)
  for (const bag of boxes) {
    const path = normEffectiveDebugToken(pickMerged(bag, 'effectivePathCode', 'effective_path_code'))
    const intent = normEffectiveDebugToken(pickMerged(bag, 'effectiveIntentCode', 'effective_intent_code'))

    if (path === 'stock_reduce_query_path' || intent === 'stock_reduce_query') return 'stock_reduce'
    if (path === 'revenue_overview_path') return 'revenue_overview'
    if (path === 'purchase_overview_path') return 'purchase_overview'
    if (path.includes('dish_profit') || intent.includes('dish_profit')) return 'dish_profit'
  }
  return 'default'
}

/** 已合并的平铺对象（GET payload + 可选 SSE summary）→ 调试行 */
export function buildAiRunDebugFieldsFromMerged(
  merged: Record<string, unknown>,
  fallbacks: { runId?: number; conversationId?: number },
  sseSummary?: Record<string, unknown> | null,
  envelopeDetail?: unknown | null,
): AiRunDebugFields {
  const NG = '未生成'
  const conv = pickMerged(merged, 'conversationId', 'conversation_id')
  const rid = pickMerged(merged, 'runId', 'run_id')

  const ex = pickMerged(merged, 'expandedSqlDepartmentIds', 'expanded_sql_department_ids')
  const ef = pickMerged(merged, 'effectiveSqlDepartmentIds', 'effective_sql_department_ids')
  const leg = pickMerged(merged, 'queryDepartmentIds', 'query_department_ids')
  const expandedPrimary = ex ?? ef ?? leg
  const expandedSql = formatAiRunDebugValue(expandedPrimary)
  const effectiveSql = formatAiRunDebugValue(ef ?? ex)

  const containers = dishProfitCandidateContainers(merged, sseSummary)
  const purchaseFlat = gatherPurchaseAnswerPlanFlattened(containers)
  const stockReduceFlat = gatherStockReduceAnswerPlanFlattened(containers)
  const revenueFlat = gatherRevenueAnswerPlanFlattened(containers)

  const revenueStandalone = buildRevenueAnswerPlanStandaloneFields(
    merged,
    sseSummary,
    envelopeDetail,
    containers,
  )
  const diagnosisStandalone = buildDiagnosisPlanStandaloneFields(
    merged,
    sseSummary,
    envelopeDetail,
  )
  const harnessDebugPlanSource = formatHarnessPlanSourceDisplay(merged, sseSummary)

  const activePresentRaw = extractActiveAnswerPlanPresent(merged, sseSummary)
  const activePayloadRaw = extractActiveAnswerPlanPayload(merged, sseSummary)
  const purchasePresentRaw = extractPurchaseAnswerPlanPresent(merged, sseSummary)
  const purchasePayloadRaw = extractPurchaseAnswerPlanPayload(merged, sseSummary)
  const stockReducePresentRaw = extractStockReduceAnswerPlanPresent(merged, sseSummary)
  const stockReducePayloadRaw = extractStockReduceAnswerPlanPayload(merged, sseSummary)
  const revenuePresentRaw = extractRevenueAnswerPlanPresent(merged, sseSummary)
  const revenuePayloadRaw = extractRevenueAnswerPlanPayload(merged, sseSummary)
  const dishPresentRaw = extractDishProfitAnswerPlanPresent(merged, sseSummary)
  const dishPayloadRaw = extractDishProfitAnswerPlanPayload(merged, sseSummary)
  const diagnosisPresentRaw = extractDiagnosisPlanPresent(merged, sseSummary)
  const diagnosisPayloadRaw = extractDiagnosisPlanPayload(merged, sseSummary)
  const genericPresentRaw = extractAnswerPlanPresent(merged, sseSummary)
  const genericPayloadRaw = extractAnswerPlanPayload(merged, sseSummary)

  type AnswerPlanDebugSource =
    | 'activeAnswerPlan'
    | 'purchaseAnswerPlan'
    | 'stockReduceAnswerPlan'
    | 'revenueAnswerPlan'
    | 'dishProfitAnswerPlan'
    | 'diagnosisPlan'
    | 'answerPlan'

  const planBySource: Record<
    AnswerPlanDebugSource,
    {
      source: AnswerPlanDebugSource
      presentRaw: unknown
      payloadRaw: unknown
      overlayFlat: Record<string, unknown>
      parseFailConsolePrefix: string
      absentPresentTruePhrase: string
    }
  > = {
    activeAnswerPlan: {
      source: 'activeAnswerPlan',
      presentRaw: activePresentRaw,
      payloadRaw: activePayloadRaw,
      overlayFlat: {},
      parseFailConsolePrefix: 'activeAnswerPlan',
      absentPresentTruePhrase: 'activeAnswerPlan 字段',
    },
    purchaseAnswerPlan: {
      source: 'purchaseAnswerPlan',
      presentRaw: purchasePresentRaw,
      payloadRaw: purchasePayloadRaw,
      overlayFlat: purchaseFlat,
      parseFailConsolePrefix: 'purchaseAnswerPlan',
      absentPresentTruePhrase: 'purchaseAnswerPlan / 相关扁平字段',
    },
    stockReduceAnswerPlan: {
      source: 'stockReduceAnswerPlan',
      presentRaw: stockReducePresentRaw,
      payloadRaw: stockReducePayloadRaw,
      overlayFlat: stockReduceFlat,
      parseFailConsolePrefix: 'stockReduceAnswerPlan',
      absentPresentTruePhrase: 'stockReduceAnswerPlan / 相关扁平字段',
    },
    revenueAnswerPlan: {
      source: 'revenueAnswerPlan',
      presentRaw: revenuePresentRaw,
      payloadRaw: revenuePayloadRaw,
      overlayFlat: revenueFlat,
      parseFailConsolePrefix: 'revenueAnswerPlan',
      absentPresentTruePhrase: 'revenueAnswerPlan / 相关扁平字段',
    },
    dishProfitAnswerPlan: {
      source: 'dishProfitAnswerPlan',
      presentRaw: dishPresentRaw,
      payloadRaw: dishPayloadRaw,
      overlayFlat: {},
      parseFailConsolePrefix: 'dishProfitAnswerPlan',
      absentPresentTruePhrase: 'dishProfitAnswerPlan 字段',
    },
    diagnosisPlan: {
      source: 'diagnosisPlan',
      presentRaw: diagnosisPresentRaw,
      payloadRaw: diagnosisPayloadRaw,
      overlayFlat: {},
      parseFailConsolePrefix: 'diagnosisPlan',
      absentPresentTruePhrase: 'diagnosisPlan 字段',
    },
    answerPlan: {
      source: 'answerPlan',
      presentRaw: genericPresentRaw,
      payloadRaw: genericPayloadRaw,
      overlayFlat: {},
      parseFailConsolePrefix: 'answerPlan',
      absentPresentTruePhrase: 'answerPlan 字段',
    },
  }

  const pathProfile = classifyAnswerPlanPathProfile(merged, sseSummary)

  const ORDER_BY_PROFILE: Record<AnswerPlanPathProfile, AnswerPlanDebugSource[]> = {
    /** 出库 / 核销：active → stockReduce；仅用 summary/harness/SSE 内的 stockReduce*，禁止 purchase 残留命中 */
    stock_reduce: ['activeAnswerPlan', 'stockReduceAnswerPlan'],
    /** 营业额概览：active → revenueAnswerPlan；禁止采购/出库/菜品毛利槽位误命中 */
    revenue_overview: ['activeAnswerPlan', 'revenueAnswerPlan'],
    /** 采购概览：剔除 stockReduce，避免误展示核销槽位 */
    purchase_overview: [
      'activeAnswerPlan',
      'purchaseAnswerPlan',
      'dishProfitAnswerPlan',
      'diagnosisPlan',
      'answerPlan',
    ],
    /** 菜品毛利相关 path：dish 优先于 purchase / stockReduce */
    dish_profit: [
      'activeAnswerPlan',
      'dishProfitAnswerPlan',
      'purchaseAnswerPlan',
      'stockReduceAnswerPlan',
      'diagnosisPlan',
      'answerPlan',
    ],
    default: [
      'activeAnswerPlan',
      'purchaseAnswerPlan',
      'stockReduceAnswerPlan',
      'revenueAnswerPlan',
      'dishProfitAnswerPlan',
      'diagnosisPlan',
      'answerPlan',
    ],
  }

  const orderedPlanCandidates = ORDER_BY_PROFILE[pathProfile].map((id) => planBySource[id])

  const chosen = orderedPlanCandidates.find((c) =>
    answerPlanBranchUsable(c.presentRaw, c.payloadRaw, c.overlayFlat),
  )

  let answerPlanPlanSource: string = '（未命中）'
  function bumpedPresentRaw(
    raw: unknown,
    payloadRaw: unknown,
    overlayFlat: Record<string, unknown>,
  ): unknown {
    const overlayHasKeys = Object.keys(overlayFlat).length > 0
    const payloadHas = payloadRaw !== undefined && payloadRaw !== null
    const triNow = normalizePresentKnown(raw)

    if (triNow === false && !payloadHas && !overlayHasKeys) return raw
    if (triNow === false && (payloadHas || overlayHasKeys)) return true
    if ((triNow === undefined || raw === undefined || raw === null) && (payloadHas || overlayHasKeys))
      return true

    return raw
  }

  function fillSemanticFromPlan(p: Record<string, unknown>): {
    ty: string
    sk: string
    sd: string
    fr: string
    sr: string
    db: string
  } {
    return {
      ty: formatAiRunDebugValue(pickAnswerPlanSemantic(p, 'type')),
      sk: formatAiRunDebugValue(pickAnswerPlanSemantic(p, 'sortKey')),
      sd: formatAiRunDebugValue(pickAnswerPlanSemantic(p, 'sortDirection')),
      fr: formatAiRunDebugValue(pickAnswerPlanSemantic(p, 'focusRows')),
      sr: formatAiRunDebugValue(pickAnswerPlanSemantic(p, 'secondaryRows')),
      db: formatAiRunDebugValue(pickAnswerPlanSemantic(p, 'debug')),
    }
  }

  function finalizeAnswerPlanUI(opts: {
    effPresentRaw: unknown
    payloadRaw: unknown
    overlayFlat?: Record<string, unknown>
    parseFailConsolePrefix: string
    absentPresentTruePhrase?: string
  }): {
    dishProfitAnswerPlanPresentDisplay: string
    dishProfitAnswerPlanNote: string
    dishProfitAnswerPlanType: string
    dishProfitAnswerPlanSortKey: string
    dishProfitAnswerPlanSortDirection: string
    dishProfitAnswerPlanFocusRows: string
    dishProfitAnswerPlanSecondaryRows: string
    dishProfitAnswerPlanDebug: string
  } {
    const overlayFlat = opts.overlayFlat ?? {}
    let noteOut = ''

    let dishProfitAnswerPlanPresentDisplay = dishProfitAnswerPlanPresentLine(opts.effPresentRaw)

    let dishProfitAnswerPlanType: string
    let dishProfitAnswerPlanSortKey: string
    let dishProfitAnswerPlanSortDirection: string
    let dishProfitAnswerPlanFocusRows: string
    let dishProfitAnswerPlanSecondaryRows: string
    let dishProfitAnswerPlanDebug: string

    const triEff = normalizePresentKnown(opts.effPresentRaw)
    const pr = opts.payloadRaw
    const coerced = coerceDishProfitAnswerPlanObject(pr ?? undefined)
    const mergedPlan: Record<string, unknown> = { ...overlayFlat, ...(coerced ?? {}) }

    const parsedOkFromCoerced = answerPlanParseOk(coerced)
    const hasSemantics = parsedOkFromCoerced || anyAnswerPlanSemantics(mergedPlan)

    if (
      triEff === true &&
      pr !== undefined &&
      pr !== null &&
      !hasSemantics
    ) {
      noteOut = `解析失败，请查看 raw（控制台已打印 [AI RUN DEBUG] ${opts.parseFailConsolePrefix} raw）`
      console.error(`[AI RUN DEBUG] ${opts.parseFailConsolePrefix} parse failed; raw =`, pr)
    }

    const phrase = opts.absentPresentTruePhrase
    if (phrase && triEff === true && (pr === undefined || pr === null) && !hasSemantics) {
      noteOut =
        noteOut ? `${noteOut}；present: true，但未下发 ${phrase}` : `present: true，但未下发 ${phrase}`
      console.warn(`[AI RUN DEBUG] ${opts.parseFailConsolePrefix}: present=true but payload absent`)
    }

    /** explicit present=false ⇒ 整块未生成（与旧 dish 特例一致） */
    if (
      triEff === false &&
      (pr === undefined || pr === null) &&
      Object.keys(overlayFlat).length === 0
    ) {
      dishProfitAnswerPlanType = NG
      dishProfitAnswerPlanSortKey = NG
      dishProfitAnswerPlanSortDirection = NG
      dishProfitAnswerPlanFocusRows = NG
      dishProfitAnswerPlanSecondaryRows = NG
      dishProfitAnswerPlanDebug = NG
    } else if (hasSemantics) {
      const r = fillSemanticFromPlan(mergedPlan)
      dishProfitAnswerPlanType = r.ty
      dishProfitAnswerPlanSortKey = r.sk
      dishProfitAnswerPlanSortDirection = r.sd
      dishProfitAnswerPlanFocusRows = r.fr
      dishProfitAnswerPlanSecondaryRows = r.sr
      dishProfitAnswerPlanDebug = r.db
    } else {
      const empty = formatAiRunDebugValue(undefined)
      dishProfitAnswerPlanType = empty
      dishProfitAnswerPlanSortKey = empty
      dishProfitAnswerPlanSortDirection = empty
      dishProfitAnswerPlanFocusRows = empty
      dishProfitAnswerPlanSecondaryRows = empty
      dishProfitAnswerPlanDebug = empty
    }

    if (triEff === true && noteOut.includes('解析失败')) {
      const empty = formatAiRunDebugValue(undefined)
      dishProfitAnswerPlanType = empty
      dishProfitAnswerPlanSortKey = empty
      dishProfitAnswerPlanSortDirection = empty
      dishProfitAnswerPlanFocusRows = empty
      dishProfitAnswerPlanSecondaryRows = empty
      dishProfitAnswerPlanDebug = empty
    }

    return {
      dishProfitAnswerPlanPresentDisplay,
      dishProfitAnswerPlanNote: noteOut,
      dishProfitAnswerPlanType,
      dishProfitAnswerPlanSortKey,
      dishProfitAnswerPlanSortDirection,
      dishProfitAnswerPlanFocusRows,
      dishProfitAnswerPlanSecondaryRows,
      dishProfitAnswerPlanDebug,
    }
  }

  let dishProfitAnswerPlanPresentDisplay = 'present: false'
  let dishProfitAnswerPlanNote = ''
  let dishProfitAnswerPlanType = NG
  let dishProfitAnswerPlanSortKey = NG
  let dishProfitAnswerPlanSortDirection = NG
  let dishProfitAnswerPlanFocusRows = NG
  let dishProfitAnswerPlanSecondaryRows = NG
  let dishProfitAnswerPlanDebug = NG

  if (pathProfile === 'stock_reduce') {
    answerPlanPlanSource = 'stockReduceAnswerPlan'
    if (chosen) {
      const eff = bumpedPresentRaw(chosen.presentRaw, chosen.payloadRaw, chosen.overlayFlat)
      const r = finalizeAnswerPlanUI({
        effPresentRaw: eff,
        payloadRaw: chosen.payloadRaw,
        overlayFlat: chosen.overlayFlat,
        parseFailConsolePrefix: chosen.parseFailConsolePrefix,
        absentPresentTruePhrase: chosen.absentPresentTruePhrase,
      })
      dishProfitAnswerPlanPresentDisplay = r.dishProfitAnswerPlanPresentDisplay
      dishProfitAnswerPlanNote = r.dishProfitAnswerPlanNote
      dishProfitAnswerPlanType = r.dishProfitAnswerPlanType
      dishProfitAnswerPlanSortKey = r.dishProfitAnswerPlanSortKey
      dishProfitAnswerPlanSortDirection = r.dishProfitAnswerPlanSortDirection
      dishProfitAnswerPlanFocusRows = r.dishProfitAnswerPlanFocusRows
      dishProfitAnswerPlanSecondaryRows = r.dishProfitAnswerPlanSecondaryRows
      dishProfitAnswerPlanDebug = r.dishProfitAnswerPlanDebug
    } else {
      dishProfitAnswerPlanPresentDisplay = 'present: false'
      dishProfitAnswerPlanNote = ''
      dishProfitAnswerPlanType = NG
      dishProfitAnswerPlanSortKey = NG
      dishProfitAnswerPlanSortDirection = NG
      dishProfitAnswerPlanFocusRows = NG
      dishProfitAnswerPlanSecondaryRows = NG
      dishProfitAnswerPlanDebug = NG
    }
  } else if (pathProfile === 'revenue_overview') {
    answerPlanPlanSource = 'revenueAnswerPlan'
    if (chosen) {
      const eff = bumpedPresentRaw(chosen.presentRaw, chosen.payloadRaw, chosen.overlayFlat)
      const r = finalizeAnswerPlanUI({
        effPresentRaw: eff,
        payloadRaw: chosen.payloadRaw,
        overlayFlat: chosen.overlayFlat,
        parseFailConsolePrefix: chosen.parseFailConsolePrefix,
        absentPresentTruePhrase: chosen.absentPresentTruePhrase,
      })
      dishProfitAnswerPlanPresentDisplay = r.dishProfitAnswerPlanPresentDisplay
      dishProfitAnswerPlanNote = r.dishProfitAnswerPlanNote
      dishProfitAnswerPlanType = r.dishProfitAnswerPlanType
      dishProfitAnswerPlanSortKey = r.dishProfitAnswerPlanSortKey
      dishProfitAnswerPlanSortDirection = r.dishProfitAnswerPlanSortDirection
      dishProfitAnswerPlanFocusRows = r.dishProfitAnswerPlanFocusRows
      dishProfitAnswerPlanSecondaryRows = r.dishProfitAnswerPlanSecondaryRows
      dishProfitAnswerPlanDebug = r.dishProfitAnswerPlanDebug
    } else {
      dishProfitAnswerPlanPresentDisplay = 'present: false'
      dishProfitAnswerPlanNote = ''
      dishProfitAnswerPlanType = NG
      dishProfitAnswerPlanSortKey = NG
      dishProfitAnswerPlanSortDirection = NG
      dishProfitAnswerPlanFocusRows = NG
      dishProfitAnswerPlanSecondaryRows = NG
      dishProfitAnswerPlanDebug = NG
    }
  } else if (chosen) {
    answerPlanPlanSource = chosen.source
    const eff = bumpedPresentRaw(chosen.presentRaw, chosen.payloadRaw, chosen.overlayFlat)
    const r = finalizeAnswerPlanUI({
      effPresentRaw: eff,
      payloadRaw: chosen.payloadRaw,
      overlayFlat: chosen.overlayFlat,
      parseFailConsolePrefix: chosen.parseFailConsolePrefix,
      absentPresentTruePhrase: chosen.absentPresentTruePhrase,
    })
    dishProfitAnswerPlanPresentDisplay = r.dishProfitAnswerPlanPresentDisplay
    dishProfitAnswerPlanNote = r.dishProfitAnswerPlanNote
    dishProfitAnswerPlanType = r.dishProfitAnswerPlanType
    dishProfitAnswerPlanSortKey = r.dishProfitAnswerPlanSortKey
    dishProfitAnswerPlanSortDirection = r.dishProfitAnswerPlanSortDirection
    dishProfitAnswerPlanFocusRows = r.dishProfitAnswerPlanFocusRows
    dishProfitAnswerPlanSecondaryRows = r.dishProfitAnswerPlanSecondaryRows
    dishProfitAnswerPlanDebug = r.dishProfitAnswerPlanDebug
  } else {
    dishProfitAnswerPlanPresentDisplay = 'present: false'
    dishProfitAnswerPlanNote = ''
  }

  const out: AiRunDebugFields = {
    conversationId: formatAiRunDebugValue(
      conv !== undefined && conv !== null ? conv : fallbacks.conversationId,
    ),
    runId: formatAiRunDebugValue(rid !== undefined && rid !== null ? rid : fallbacks.runId),
    effectiveIntentCode: formatAiRunDebugValue(
      pickMerged(merged, 'effectiveIntentCode', 'effective_intent_code'),
    ),
    effectivePathCode: formatAiRunDebugValue(
      pickMerged(merged, 'effectivePathCode', 'effective_path_code'),
    ),
    effectiveTimeWindowSource: formatAiRunDebugValue(
      pickMerged(merged, 'effectiveTimeWindowSource', 'effective_time_window_source'),
    ),
    startDate: formatAiRunDebugValue(pickMerged(merged, 'startDate', 'start_date')),
    endDate: formatAiRunDebugValue(pickMerged(merged, 'endDate', 'end_date')),
    scopeType: formatAiRunDebugValue(pickMerged(merged, 'scopeType', 'scope_type')),
    visibleStores: formatAiRunDebugValue(pickMerged(merged, 'visibleStores', 'visible_stores')),
    mentionedStore: formatAiRunDebugValue(pickMerged(merged, 'mentionedStore', 'mentioned_store')),
    purchaseSourceType: formatAiRunDebugValue(
      pickMerged(merged, 'purchaseSourceType', 'purchase_source_type'),
    ),
    queryScopeKind: formatAiRunDebugValue(pickMerged(merged, 'queryScopeKind', 'query_scope_kind')),
    queryStoreIds: formatAiRunDebugValue(pickMerged(merged, 'queryStoreIds', 'query_store_ids')),
    queryRealDepartmentIds: formatAiRunDebugValue(
      pickMerged(merged, 'queryRealDepartmentIds', 'query_real_department_ids'),
    ),
    queryDistributerId: formatAiRunDebugValue(
      pickMerged(merged, 'queryDistributerId', 'query_distributer_id'),
    ),
    storeToDepartmentIds: formatAiRunDebugValue(
      pickMerged(merged, 'storeToDepartmentIds', 'store_to_department_ids'),
    ),
    expandedSqlDepartmentIds: expandedSql,
    effectiveSqlDepartmentIds: effectiveSql,
    answerPlanPlanSource,
    dishProfitAnswerPlanPresentDisplay,
    dishProfitAnswerPlanNote,
    dishProfitAnswerPlanType,
    dishProfitAnswerPlanSortKey,
    dishProfitAnswerPlanSortDirection,
    dishProfitAnswerPlanFocusRows,
    dishProfitAnswerPlanSecondaryRows,
    dishProfitAnswerPlanDebug,
    harnessDebugPlanSource,
    ...revenueStandalone,
    ...diagnosisStandalone,
    usedBuildInsight: formatAiRunDebugValue(
      pickMerged(merged, 'usedBuildInsight', 'used_build_insight'),
    ),
    buildInsightRequest: formatAiRunDebugValue(
      pickMerged(merged, 'buildInsightRequest', 'build_insight_request'),
    ),
    buildInsightInputStoreRootIds: formatAiRunDebugValue(
      pickMerged(merged, 'buildInsightInputStoreRootIds', 'build_insight_input_store_root_ids'),
    ),
    buildInsightInputDepartmentIdsAllowFilter: formatAiRunDebugValue(
      pickMerged(
        merged,
        'buildInsightInputDepartmentIdsAllowFilter',
        'build_insight_input_department_ids_allow_filter',
      ),
    ),
    dishesCount: formatAiRunDebugValue(pickMerged(merged, 'dishesCount', 'dishes_count')),
    salesDishCount: formatAiRunDebugValue(
      pickMerged(merged, 'salesDishCount', 'sales_dish_count'),
    ),
    riskLevel: formatAiRunDebugValue(pickMerged(merged, 'riskLevel', 'risk_level')),
    // — Semantic Parse（LLM 原始语义）—
    rawIntentCode: formatAiRunDebugValue(pickMerged(merged, 'rawIntentCode', 'raw_intent_code')),
    rawPathCode: formatAiRunDebugValue(pickMerged(merged, 'rawPathCode', 'raw_path_code')),
    rawStructuredIntentDetail: formatAiRunDebugValue(
      pickMerged(merged, 'rawStructuredIntentDetail', 'raw_structured_intent_detail'),
    ),
    rawTimeAction: formatAiRunDebugValue(pickMerged(merged, 'rawTimeAction', 'raw_time_action')),
    rawScopeAction: formatAiRunDebugValue(pickMerged(merged, 'rawScopeAction', 'raw_scope_action')),
    rawMentionedStore: formatAiRunDebugValue(pickMerged(merged, 'rawMentionedStore', 'raw_mentioned_store')),
    rawSelectedTools: formatAiRunDebugValue(pickMerged(merged, 'rawSelectedTools', 'raw_selected_tools')),
    // — Semantic Merge（语义合并）—
    previousScopeType: formatAiRunDebugValue(pickMerged(merged, 'previousScopeType', 'previous_scope_type')),
    previousMentionedStore: formatAiRunDebugValue(
      pickMerged(merged, 'previousMentionedStore', 'previous_mentioned_store'),
    ),
    currentScopeExplicit: formatAiRunDebugValue(pickMerged(merged, 'currentScopeExplicit', 'current_scope_explicit')),
    currentScopeSignal: formatAiRunDebugValue(pickMerged(merged, 'currentScopeSignal', 'current_scope_signal')),
    scopeOverrideReason: formatAiRunDebugValue(pickMerged(merged, 'scopeOverrideReason', 'scope_override_reason')),
    finalScopeType: formatAiRunDebugValue(pickMerged(merged, 'finalScopeType', 'final_scope_type')),
    finalMentionedStore: formatAiRunDebugValue(pickMerged(merged, 'finalMentionedStore', 'final_mentioned_store')),
  }

  if (shouldLogRunDebugTrace()) {
    console.log('[AI RUN DEBUG] buildAiRunDebugFieldsFromMerged output:', out)
  }

  return out
}

/**
 * @param detail GET 剥壳后的 payload；若无 GET 可传 null，仅靠 sseSummary
 * @param sseSummary SSE `answer_delta.data.resolvedQueryContextSummary` 展开后与 GET 合并（GET 覆盖同键）
 */
export function buildAiRunDebugFields(
  detail: unknown,
  fallbacks: { runId?: number; conversationId?: number },
  sseSummary?: Record<string, unknown> | null,
): AiRunDebugFields {
  const fromGet = detail !== null && detail !== undefined ? mergeRunDetailBuckets(detail) : {}
  const merged: Record<string, unknown> = { ...(sseSummary ?? {}), ...fromGet }

  if (shouldLogRunDebugTrace()) {
    const root = asRecord(detail)
    const h = asRecord(root?.harnessDebug)
    const summary = h?.resolvedQueryContextSummary ?? h?.resolved_query_context_summary
    console.log('[AI RUN DEBUG] buildAiRunDebugFields detail payload:', detail)
    console.log('[AI RUN DEBUG] sseSummary keys:', sseSummary ? Object.keys(sseSummary) : '(none)')
    console.log(
      '[AI RUN DEBUG] dishProfitAnswerPlan raw =',
      sseSummary && typeof sseSummary === 'object' ? (sseSummary as Record<string, unknown>).dishProfitAnswerPlan : undefined,
    )
    console.log(
      '[AI RUN DEBUG] dishProfitAnswerPlanPresent =',
      sseSummary && typeof sseSummary === 'object'
        ? (sseSummary as Record<string, unknown>).dishProfitAnswerPlanPresent
        : undefined,
    )
    console.log(
      '[AI RUN DEBUG] typeof dishProfitAnswerPlan =',
      sseSummary && typeof sseSummary === 'object'
        ? typeof (sseSummary as Record<string, unknown>).dishProfitAnswerPlan
        : '(no sse)',
    )
    const extPlan = extractDishProfitAnswerPlanPayload(merged, sseSummary)
    console.log('[AI RUN DEBUG] extractDishProfitAnswerPlanPayload =', extPlan)
    console.log('[AI RUN DEBUG] extractPurchaseAnswerPlanPayload =', extractPurchaseAnswerPlanPayload(merged, sseSummary))
    console.log(
      '[AI RUN DEBUG] extractPurchaseAnswerPlanPresent =',
      extractPurchaseAnswerPlanPresent(merged, sseSummary),
    )
    console.log('[AI RUN DEBUG] extractAnswerPlanPayload =', extractAnswerPlanPayload(merged, sseSummary))
    console.log(
      '[AI RUN DEBUG] coercedAnswerPlanKeys =',
      extPlan !== undefined && extPlan !== null
        ? Object.keys(coerceDishProfitAnswerPlanObject(extPlan) ?? {})
        : [],
    )
    console.log('[AI RUN DEBUG] harnessDebug present?', !!h, 'resolvedQueryContextSummary present?', !!summary)
    console.log('[AI RUN DEBUG] merged keys (first 50):', Object.keys(merged).slice(0, 50))
  }

  return buildAiRunDebugFieldsFromMerged(merged, fallbacks, sseSummary, detail)
}

/** GET 成功后：根据 payload 与 HTTP 状态给出 harness 说明（不影响聊天） */
export function buildHarnessContextNotes(
  httpStatus: number,
  _raw: unknown,
  payload: unknown,
): string {
  if (httpStatus === 404) return 'GET 404：可能后端重启或请求打到不同实例'
  if (httpStatus >= 400) return `GET HTTP ${httpStatus}`
  const p = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null
  if (!p) return ''
  const h = (p.harnessDebug ?? p.harness_debug) as Record<string, unknown> | undefined
  if (h === undefined || h === null || typeof h !== 'object' || Array.isArray(h)) {
    return '未返回 harnessDebug（后端未挂调试段或响应体形态变化）'
  }
  const parts: string[] = []
  const dce = h.debugContextEnabled ?? h.debug_context_enabled
  const rqcp = h.resolvedQueryContextPresent ?? h.resolved_query_context_present
  if (dce === false) {
    parts.push('debugContextEnabled=false：后端未开启 ai.harness.debug-context-enabled')
  }
  if (rqcp === false) {
    parts.push('resolvedQueryContextPresent=false：GET 时未拿到 RunState 内 resolvedQueryContext')
  }
  return parts.join('；')
}
