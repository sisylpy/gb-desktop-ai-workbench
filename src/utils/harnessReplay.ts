import type { AiMessage, AiRunDebugFields } from '@/types/ai'
import { unwrapAiRunDetailBody } from '@/api/aiApi'
import {
  mergeRunDetailBuckets,
  coerceDishProfitAnswerPlanObject,
  pickAnswerPlanSemantic,
  extractDishProfitAnswerPlanPayload,
} from '@/utils/aiRunDebug'

function pickExtra(
  merged: Record<string, unknown>,
  ...keys: string[]
): unknown {
  for (const k of keys) {
    if (Object.prototype.hasOwnProperty.call(merged, k) && merged[k] !== undefined) {
      return merged[k]
    }
  }
  return undefined
}

function debugScalarToReplay(v: string | undefined): string | number | unknown[] | Record<string, unknown> | null {
  if (v === undefined || v === '' || v === '未返回') return null
  const t = v.trim()
  if ((t.startsWith('[') && t.endsWith(']')) || (t.startsWith('{') && t.endsWith('}'))) {
    try {
      return JSON.parse(t) as unknown[] | Record<string, unknown>
    } catch {
      return v
    }
  }
  return v
}

function numOrNull(n: unknown): number | null {
  if (n === undefined || n === null) return null
  const x = typeof n === 'number' ? n : Number(n)
  return Number.isFinite(x) ? x : null
}

/** Replay 中与 Run 摘要对齐：优先使用合并 payload 原始对象（多路径抽取 + coerce） */
function buildDishProfitAnswerPlanReplay(
  merged: Record<string, unknown>,
  fields: AiRunDebugFields | null,
  sseSummary: Record<string, unknown> | undefined,
): Record<string, unknown> | null {
  const raw = extractDishProfitAnswerPlanPayload(merged, sseSummary ?? null)
  const coerced = coerceDishProfitAnswerPlanObject(raw ?? undefined)
  if (coerced && Object.keys(coerced).length > 0) {
    return {
      type: pickAnswerPlanSemantic(coerced, 'type') ?? null,
      sortKey: pickAnswerPlanSemantic(coerced, 'sortKey') ?? null,
      sortDirection: pickAnswerPlanSemantic(coerced, 'sortDirection') ?? null,
      focusRows: pickAnswerPlanSemantic(coerced, 'focusRows') ?? null,
      secondaryRows: pickAnswerPlanSemantic(coerced, 'secondaryRows') ?? null,
      debug: pickAnswerPlanSemantic(coerced, 'debug') ?? null,
    }
  }
  if (!fields) return null
  const unset = (v: string) => v === '未返回'
  if (
    unset(fields.dishProfitAnswerPlanType) &&
    unset(fields.dishProfitAnswerPlanSortKey) &&
    unset(fields.dishProfitAnswerPlanSortDirection) &&
    unset(fields.dishProfitAnswerPlanFocusRows) &&
    unset(fields.dishProfitAnswerPlanSecondaryRows) &&
    unset(fields.dishProfitAnswerPlanDebug)
  ) {
    return null
  }
  return {
    type: unset(fields.dishProfitAnswerPlanType) ? null : fields.dishProfitAnswerPlanType,
    sortKey: debugScalarToReplay(fields.dishProfitAnswerPlanSortKey),
    sortDirection: unset(fields.dishProfitAnswerPlanSortDirection)
      ? null
      : fields.dishProfitAnswerPlanSortDirection,
    focusRows: debugScalarToReplay(fields.dishProfitAnswerPlanFocusRows),
    secondaryRows: debugScalarToReplay(fields.dishProfitAnswerPlanSecondaryRows),
    debug: debugScalarToReplay(fields.dishProfitAnswerPlanDebug),
  }
}

function cidFromFields(d: AiRunDebugFields | null | undefined): number | null {
  if (!d) return null
  return numOrNull(d.conversationId === '未返回' ? null : d.conversationId)
}

/** 生成 Harness Replay 用 JSON（缺失字段为 null） */
export function buildHarnessReplayPayload(message: AiMessage): Record<string, unknown> {
  const fields = message.runDebugFields ?? message.runDebug ?? null
  const conv = message.runConversationId ?? cidFromFields(fields)
  const runId = message.runId ?? numOrNull(fields?.runId === '未返回' ? null : fields?.runId)

  let merged: Record<string, unknown> = { ...(message.sseResolvedQueryContextSummary ?? {}) }
  if (message.runDebugRaw != null) {
    const payload = unwrapAiRunDetailBody(message.runDebugRaw)
    merged = { ...merged, ...mergeRunDetailBuckets(payload) }
  }

  const storeRoot =
    pickExtra(merged, 'storeRootDepartmentIds', 'store_root_department_ids') ?? null
  const actualQuery =
    pickExtra(
      merged,
      'actualQueryDepartmentIds',
      'actual_query_department_ids',
      'expandedSqlDepartmentIds',
      'expanded_sql_department_ids',
      'effectiveSqlDepartmentIds',
      'effective_sql_department_ids',
    ) ?? null
  const visibleFromMerged = pickExtra(merged, 'visibleStores', 'visible_stores')

  const visibleStores =
    fields != null ? debugScalarToReplay(fields.visibleStores) : (visibleFromMerged ?? null)

  const debug: Record<string, unknown> = {
    effectiveIntentCode:
      fields && fields.effectiveIntentCode !== '未返回' ? fields.effectiveIntentCode : null,
    effectivePathCode: fields && fields.effectivePathCode !== '未返回' ? fields.effectivePathCode : null,
    effectiveTimeWindowSource:
      fields && fields.effectiveTimeWindowSource !== '未返回'
        ? fields.effectiveTimeWindowSource
        : null,
    startDate: fields && fields.startDate !== '未返回' ? fields.startDate : null,
    endDate: fields && fields.endDate !== '未返回' ? fields.endDate : null,
    scopeType: fields && fields.scopeType !== '未返回' ? fields.scopeType : null,
    visibleStores,
    queryScopeKind: fields && fields.queryScopeKind !== '未返回' ? fields.queryScopeKind : null,
    queryStoreIds:
      fields && fields.queryStoreIds !== '未返回' ? debugScalarToReplay(fields.queryStoreIds) : null,
    queryRealDepartmentIds:
      fields && fields.queryRealDepartmentIds !== '未返回'
        ? debugScalarToReplay(fields.queryRealDepartmentIds)
        : null,
    queryDistributerId:
      fields && fields.queryDistributerId !== '未返回' ? fields.queryDistributerId : null,
    storeToDepartmentIds:
      fields && fields.storeToDepartmentIds !== '未返回'
        ? debugScalarToReplay(fields.storeToDepartmentIds)
        : null,
    expandedSqlDepartmentIds:
      fields && fields.expandedSqlDepartmentIds !== '未返回'
        ? debugScalarToReplay(fields.expandedSqlDepartmentIds)
        : (pickExtra(merged, 'expandedSqlDepartmentIds', 'expanded_sql_department_ids') ??
          pickExtra(merged, 'effectiveSqlDepartmentIds', 'effective_sql_department_ids') ??
          null),
    effectiveSqlDepartmentIds:
      fields && fields.effectiveSqlDepartmentIds !== '未返回'
        ? debugScalarToReplay(fields.effectiveSqlDepartmentIds)
        : null,
    storeRootDepartmentIds: storeRoot ?? null,
    actualQueryDepartmentIds: actualQuery ?? null,
    purchaseSourceType:
      fields && fields.purchaseSourceType !== '未返回' ? fields.purchaseSourceType : null,
    mentionedStore: fields && fields.mentionedStore !== '未返回' ? fields.mentionedStore : null,
    usedBuildInsight: fields && fields.usedBuildInsight !== '未返回' ? fields.usedBuildInsight : null,
    buildInsightRequest:
      fields && fields.buildInsightRequest !== '未返回' ? fields.buildInsightRequest : null,
    buildInsightInputStoreRootIds:
      fields && fields.buildInsightInputStoreRootIds !== '未返回'
        ? debugScalarToReplay(fields.buildInsightInputStoreRootIds)
        : null,
    buildInsightInputDepartmentIdsAllowFilter:
      fields && fields.buildInsightInputDepartmentIdsAllowFilter !== '未返回'
        ? debugScalarToReplay(fields.buildInsightInputDepartmentIdsAllowFilter)
        : null,
    dishesCount: fields && fields.dishesCount !== '未返回' ? fields.dishesCount : null,
    salesDishCount: fields && fields.salesDishCount !== '未返回' ? fields.salesDishCount : null,
    riskLevel: fields && fields.riskLevel !== '未返回' ? fields.riskLevel : null,
    dishProfitAnswerPlan: buildDishProfitAnswerPlanReplay(
      merged,
      fields,
      message.sseResolvedQueryContextSummary,
    ),
  }

  const userMessage = message.turnUserMessage ?? null
  const content = message.content?.trim() ?? ''
  const assistantPreview = content !== '' ? content.slice(0, 800) : null

  return {
    conversationId: conv,
    runId: runId ?? null,
    userMessage,
    assistantPreview,
    createdAt: message.createdAt ?? null,
    debug,
  }
}

export async function copyHarnessReplayToClipboard(message: AiMessage): Promise<void> {
  const payload = buildHarnessReplayPayload(message)
  const text = JSON.stringify(payload, null, 2)
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return
  }
  const ta = document.createElement('textarea')
  ta.value = text
  ta.style.position = 'fixed'
  ta.style.left = '-9999px'
  document.body.appendChild(ta)
  ta.select()
  document.execCommand('copy')
  document.body.removeChild(ta)
}
