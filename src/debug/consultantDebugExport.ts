/**
 * 临时诊断：导出顾问页前台状态 JSON（不写后端 / 不改变业务）。
 * Console: window.__exportConsultantDebug()
 *
 * @deprecated 计划在 D-Advisor-10C 移除（正式历史已由 GET …/conversation 覆盖后，调试导出可下线）。
 */
import router from '@/router'
import {
  consultantWorkflowNeedsAutoRefresh,
  useConsultantWorkflowRuntimeStore,
  type ConsultantWorkflowRuntimeSnapshot,
} from '@/stores/consultantWorkflowRuntimeStore'
import { useChatStore } from '@/stores/chatStore'
import type { AiMessage, ConsultantWorkflowResultCardPersist } from '@/types/ai'
import { filterConsultantDisplayedMessages } from '@/utils/consultantChatDisplay'

export type ConsultantDebugExportViewContext = {
  getAdvisorId: () => number | null
  getAdvisorName: () => string
}

let registeredViewCtx: ConsultantDebugExportViewContext | null = null

export function registerConsultantDebugExport(ctx: ConsultantDebugExportViewContext): void {
  registeredViewCtx = ctx
}

export function unregisterConsultantDebugExport(): void {
  registeredViewCtx = null
}

function deepCloneJson<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T
}

function resolveAdvisorId(): number | null {
  const fromView = registeredViewCtx?.getAdvisorId()
  if (fromView != null && Number.isFinite(fromView)) return fromView

  const route = router.currentRoute.value
  const raw = route.query.advisor
  if (typeof raw === 'string' && raw.trim() !== '' && Number.isFinite(Number(raw))) {
    return Number(raw)
  }

  const chat = useChatStore()
  const sel = chat.selectedConversationLocalId ?? ''
  const m = /^consultant_(\d+)$/.exec(sel)
  if (m != null && Number.isFinite(Number(m[1]))) return Number(m[1])

  return null
}

function resolveAdvisorName(advisorId: number | null): string {
  const fromView = registeredViewCtx?.getAdvisorName()?.trim()
  if (fromView) return fromView
  const chat = useChatStore()
  if (advisorId == null) return ''
  const row = chat.conversationList.find((c) => c.localId === `consultant_${advisorId}`)
  return (row?.title ?? '').trim()
}

/** 兼容 message 上可能存在的扩展字段（不写入类型） */
function messageLoosePick(m: AiMessage): Record<string, unknown> {
  const r = m as unknown as Record<string, unknown>
  return {
    body: r.body,
    text: r.text,
    type: r.type,
    localType: r.localType,
  }
}

function combinedUserText(m: AiMessage): string {
  const loose = messageLoosePick(m)
  return [m.content, loose.body, loose.text].map((x) => String(x ?? '')).join('\n')
}

function combinedAssistantBubbleText(m: AiMessage): string {
  const loose = messageLoosePick(m)
  return [m.content, loose.body, loose.text].map((x) => String(x ?? '')).join('\n').trim()
}

function summarizeMessage(index: number, m: AiMessage) {
  const loose = messageLoosePick(m)
  const wf = m.consultantWorkflowResult
  const ar = m.consultantAdvisorAiRun
  const wfSumm: Record<string, unknown> | undefined = wf
    ? {
        advisorId: wf.advisorId,
        workflowRunId: wf.workflowRunId,
        runId: wf.runId,
        workflowId: wf.workflowId,
        workflowName: wf.workflowName,
        status: wf.status,
        resultSummary: wf.resultSummary,
        answerPreview: wf.answerPreview,
        errorMessage: wf.errorMessage,
        finishedAt: wf.finishedAt,
        workflowRuntimeSyncedAt: wf.workflowRuntimeSyncedAt,
        workflowGetSyncedAt: wf.workflowGetSyncedAt,
        updatedAt: (wf as ConsultantWorkflowResultCardPersist & { updatedAt?: string }).updatedAt,
      }
    : undefined

  return {
    index,
    id: m.id,
    localId: m.localId,
    role: m.role,
    content: m.content,
    body: loose.body,
    text: loose.text,
    type: loose.type,
    localType: loose.localType,
    consultantLocalMessagePurpose: m.consultantLocalMessagePurpose ?? null,
    runId: m.runId ?? null,
    advisorId:
      typeof ar?.advisorId === 'number' && Number.isFinite(ar.advisorId)
        ? ar.advisorId
        : (wf?.advisorId ?? null),
    createdAt: m.createdAt ?? null,
    updatedAt: m.updatedAt ?? null,
    consultantAdvisorAiRun: ar
      ? {
          advisorId: ar.advisorId,
          status: ar.status ?? null,
          answerPreview: ar.answerPreview,
          updatedAt: ar.updatedAt ?? null,
        }
      : null,
    consultantWorkflowResult: wfSumm ?? null,
  }
}

function collectKeyFlags(bucket: AiMessage[], displayed: AiMessage[], currentMsgs: AiMessage[]) {
  const hasWorkflowExplanationUserMessage = bucket.some(
    (m) => m.role === 'user' && combinedUserText(m).includes('请解读'),
  )

  const explAssistants = bucket.filter(
    (m) => m.role === 'assistant' && m.consultantLocalMessagePurpose === 'workflow_explanation',
  )
  const workflowExplanationAssistantRunIds = explAssistants
    .map((m) => m.runId)
    .filter((r) => r != null && String(r).trim().length > 0)

  const hasAssistantWithAnswerPreview = bucket.some((m) => {
    const ap = (m.consultantAdvisorAiRun?.answerPreview ?? '').trim()
    return m.role === 'assistant' && ap.length > 0
  })

  const hasAssistantContentEmptyButPreviewExists = bucket.some((m) => {
    if (m.role !== 'assistant') return false
    const ap = (m.consultantAdvisorAiRun?.answerPreview ?? '').trim()
    const bubbleEmpty = combinedAssistantBubbleText(m).length === 0
    return bubbleEmpty && ap.length > 0
  })

  const wfExplain = (list: AiMessage[]) =>
    list.some((m) => m.consultantLocalMessagePurpose === 'workflow_explanation')

  const wfCardsSrc = bucket.filter((m) => m.consultantWorkflowResult != null)
  const workflowResultCards = wfCardsSrc.map((m) => {
    const c = m.consultantWorkflowResult!
    return {
      messageLocalId: m.localId ?? null,
      workflowRunId: c.workflowRunId ?? null,
      runId: c.runId ?? null,
      status: c.status ?? null,
      resultSummaryEmpty: !(c.resultSummary ?? '').trim().length,
      answerPreviewEmpty: !(c.answerPreview ?? '').trim().length,
      errorMessageEmpty: !(c.errorMessage ?? '').trim().length,
    }
  })

  return {
    hasWorkflowExplanationUserMessage,
    hasWorkflowExplanationAssistantMessage: explAssistants.length > 0,
    workflowExplanationAssistantRunIds,
    hasAssistantWithAnswerPreview,
    hasAssistantContentEmptyButPreviewExists,
    displayedContainsWorkflowExplanation: wfExplain(displayed),
    bucketContainsWorkflowExplanation: wfExplain(bucket),
    currentMessagesContainsWorkflowExplanation: wfExplain(currentMsgs),
    hasWorkflowResultCard: wfCardsSrc.length > 0,
    workflowResultCards,
  }
}

function snapshotExtras(s: ConsultantWorkflowRuntimeSnapshot): Record<string, unknown> {
  return { ...deepCloneJson(s) }
}

export function exportConsultantDebugToDownload(): string {
  const chat = useChatStore()
  const wfStore = useConsultantWorkflowRuntimeStore()
  const route = router.currentRoute.value

  const advisorId = resolveAdvisorId()
  const expectedLid = advisorId != null ? `consultant_${advisorId}` : null
  const advisorName = resolveAdvisorName(advisorId)
  const selectedLid = chat.selectedConversationLocalId

  const bucket =
    advisorId != null ? (chat.messagesByConversationId[`consultant_${advisorId}`] ?? []) : []
  const displayed = filterConsultantDisplayedMessages(bucket)
  const currentMessages = chat.currentMessages

  const conversationListSummaries = chat.conversationList.map((c, index) => ({
    index,
    id: c.serverConversationId ?? c.localId,
    localId: c.localId,
    title: c.title,
    isLocal: c.isLocal ?? null,
    conversationId: c.serverConversationId ?? null,
    consultantAdvisorId: c.consultantAdvisorId ?? null,
    updatedAt: c.updatedAt ?? null,
    type: undefined,
    conversationType: undefined,
    createTime: undefined,
  }))

  const runtimeSnapshotRaw =
    advisorId != null ? wfStore.snapshotForAdvisor(advisorId) : undefined
  const workflowRuntimeSnapshot = runtimeSnapshotRaw
    ? snapshotExtras(runtimeSnapshotRaw)
    : null

  const keyBooleanDiagnostics = {
    ...collectKeyFlags(bucket, displayed, currentMessages),
    consultantWorkflowNeedsAutoRefreshSnapshot:
      runtimeSnapshotRaw != null ? consultantWorkflowNeedsAutoRefresh(runtimeSnapshotRaw) : null,
  }

  const timestamp = Date.now()
  const advisorTag = advisorId != null ? String(advisorId) : 'unknown'
  const filename = `consultant-debug-${advisorTag}-${timestamp}.json`

  const payload = {
    _exportMeta: {
      exportKind: 'D-Advisor-debug-export',
      note: '临时诊断导出；不包含后端变更。conversationListSummaries 来自 chatStore.conversationList。',
      filename,
      timestampISO: new Date(timestamp).toISOString(),
    },
    context: {
      routePath: route.path,
      routeFullPath: route.fullPath,
      queryAdvisor: route.query.advisor ?? null,
      currentAdvisorIdNum: advisorId,
      currentAdvisorName: advisorName,
      selectedConversationLocalId: selectedLid,
      expectedConsultantLocalId: expectedLid,
      selectedMatchesConsultantBucket:
        expectedLid != null ? selectedLid === expectedLid : null as boolean | null,
      timestamp,
      timestampISO: new Date(timestamp).toISOString(),
      hadRegisteredConsultantsViewCtx: registeredViewCtx != null,
    },
    chatConversationListSummaries: conversationListSummaries,
    consultantBucket: {
      localId: expectedLid,
      messagesRaw: deepCloneJson(bucket),
      messageSummaries: bucket.map((m, i) => summarizeMessage(i, m)),
    },
    consultantDisplayedMessages: {
      description: '与 ConsultantsView.consultantDisplayedMessages 同源：filterConsultantDisplayedMessages(consultant bucket)',
      messagesRaw: deepCloneJson(displayed),
      messageSummaries: displayed.map((m, i) => summarizeMessage(i, m)),
    },
    currentMessagesFromChatGetter: {
      description: 'chatStore.currentMessages（依 selectedConversationLocalId）',
      selectedConversationLocalId: selectedLid,
      messagesRaw: deepCloneJson(currentMessages),
      messageSummaries: currentMessages.map((m, i) => summarizeMessage(i, m)),
    },
    consultantWorkflowRuntime: {
      advisorId,
      snapshot: workflowRuntimeSnapshot,
    },
    keyBooleanDiagnostics,
  }

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)

  console.log('[D-Advisor-debug-export] exported consultant debug', filename, keyBooleanDiagnostics)
  return filename
}

export function attachConsultantDebugExportToWindow(): void {
  if (typeof window === 'undefined') return
  window.__exportConsultantDebug = (): void => {
    try {
      exportConsultantDebugToDownload()
    } catch (e) {
      console.error('[D-Advisor-debug-export] export failed', e)
    }
  }
}

export function detachConsultantDebugExportFromWindow(): void {
  if (typeof window === 'undefined') return
  if (window.__exportConsultantDebug) {
    delete window.__exportConsultantDebug
  }
}
