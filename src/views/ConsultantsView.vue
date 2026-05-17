<template>
  <div class="consultants-root">
    <aside class="subnav" aria-label="顾问列表">
      <div class="subnav-title">顾问</div>
      <div v-if="listLoading" class="subnav-muted">加载中…</div>
      <div v-else-if="listError" class="subnav-error">{{ listError }}</div>
      <ul v-else class="subnav-list">
        <li v-for="item in advisorsList" :key="item.id">
          <button
            type="button"
            class="subnav-item"
            :class="{ active: item.id === currentAdvisorIdNum }"
            @click="selectAdvisor(item.id)"
          >
            {{ item.name }}
          </button>
        </li>
      </ul>
    </aside>

    <section class="chat-col">
      <header class="chat-head">
        <div class="chat-head-top">
          <h1 class="advisor-name">{{ displayName }}</h1>
          <div v-if="chat.messagesLoading" class="chat-head-loading">
            <el-icon class="is-loading"><Loading /></el-icon>
          </div>
        </div>
        <template v-if="detailLoading">
          <p class="advisor-tagline muted-loading">加载顾问详情…</p>
        </template>
        <template v-else>
          <p v-if="displaySubtitle" class="advisor-subtitle">{{ displaySubtitle }}</p>
          <p v-if="displayBody" class="advisor-tagline">{{ displayBody }}</p>
        </template>
        <div class="example-row">
          <span class="example-label">试试问</span>
          <div v-if="detailLoading" class="example-chips muted-loading">…</div>
          <div v-else-if="exampleQuestions.length" class="example-chips">
            <button
              v-for="(q, idx) in exampleQuestions"
              :key="idx"
              type="button"
              class="example-chip"
              @click="onSend(q)"
            >
              {{ q }}
            </button>
          </div>
          <p v-else class="tool-muted tight">暂无示例问题</p>
        </div>
      </header>

      <div ref="consultantBodyScrollRef" class="consultant-body-scroll" tabindex="-1">
        <div class="chat-scroll">
          <ChatMessageList
            :messages="consultantDisplayedMessages"
            :pinning-message-ids="pinningMessageIds"
            :saving-note-message-ids="savingNoteMessageIds"
            :consultant-followup-workflows="consultantRecommendedWorkflows"
            :consultant-followup-busy="workflowSuggestionBusy"
            :consultant-followup-advisor-id="currentAdvisorIdNum"
            :consultant-assistant-request-busy="advisorHarnessSubmitting"
            :consultant-workflow-card-refreshing-workflow-run-id="
              consultantWorkflowRefreshingWorkflowRunId
            "
            @pin="handlePin"
            @save-note="handleSaveNote"
            @consultant-followup-run="onWorkflowRun"
            @consultant-workflow-card-refresh="onConsultantWorkflowCardRefresh"
            @consultant-workflow-card-interpret="onConsultantWorkflowCardInterpret"
          />
        </div>
      </div>

      <footer class="chat-foot">
        <ChatInputBox
          v-model="mode"
          compact
          :busy="busy"
          :placeholder="inputPlaceholder"
          @send="onSend"
          @stop="chat.stopGeneratingByUser()"
        />
      </footer>
    </section>

    <aside class="tools-col" aria-label="顾问工具箱">
      <div class="tools-scroll">
        <section class="tool-block">
          <h2 class="tool-h">当前顾问</h2>
          <p v-if="detailLoading" class="tool-muted">加载中…</p>
          <template v-else>
            <p class="tool-strong">{{ displayName }}</p>
            <p v-if="displaySubtitle" class="tool-muted tool-muted-tight">{{ displaySubtitle }}</p>
            <p class="tool-body">{{ displayBody || '—' }}</p>
          </template>
        </section>

        <section class="tool-block">
          <h2 class="tool-h">能力说明</h2>
          <ul v-if="capabilities.length" class="tool-ul">
            <li v-for="(cap, i) in capabilities" :key="i">{{ cap }}</li>
          </ul>
          <p v-else-if="detailLoading" class="tool-muted">加载中…</p>
          <p v-else class="tool-muted">暂无</p>
        </section>

        <section class="tool-block">
          <h2 class="tool-h">常用工作流</h2>
          <p v-if="workflowsLoading" class="tool-muted">加载工作流…</p>
          <div v-else-if="workflows.length" class="workflow-btns">
            <button
              v-for="w in workflows"
              :key="w.workflowId"
              type="button"
              class="workflow-btn"
              :disabled="workflowSubmitting || currentAdvisorIdNum == null"
              @click="onWorkflowRun(w)"
            >
              {{ w.name }}
            </button>
          </div>
          <p v-else class="tool-muted">暂无绑定工作流</p>
        </section>

        <section class="tool-block">
          <h2 class="tool-h">最近运行</h2>
          <p v-if="recentRunsLoading" class="tool-muted">加载中…</p>
          <template v-else-if="!recentRuns.length">
            <p class="tool-muted">暂无运行记录</p>
          </template>
          <ul v-else class="recent-runs-list">
            <li v-for="r in recentRuns" :key="r.workflowRunId">
              <button
                type="button"
                class="recent-run-row"
                :disabled="recentRunHydratingWorkflowRunId !== null || recentRunsLoading"
                @click="onRecentRunClick(r)"
              >
                <span class="recent-run-name">{{ r.workflowName }}</span>
                <span class="recent-run-meta"
                  >{{ r.status }} · {{ formatCreateTime(r.createTime) }}</span
                >
              </button>
            </li>
          </ul>
        </section>

        <section class="tool-block">
          <h2 class="tool-h">工作沉淀</h2>
          <p class="tool-muted">
            占位：图钉 / 笔记仍在对话消息内操作；此处聚合视图后续再接。
          </p>
        </section>
      </div>
    </aside>
  </div>
</template>

<script setup lang="ts">
/**
 * D-Advisor-10 状态分工（勿在未验收前大面积删 Pinia）：
 * - 正式历史：`GET /api/ai/advisors/{advisorId}/conversation` → 合并入 `messagesByConversationId`，重开程序以此为准。
 * - Pinia（chatStore / 本页 ref）：当前会话列表渲染、pending 尾部、`POST /api/ai/runs` 后 GET / 轮询、即时 UI。
 * - `workflow_result`：`consultantWorkflowRuntimeStore` + 卡片 upsert，不进后端 conversation messages。
 *
 * D-Advisor-10C（后续单独 MR）可移除：window.__exportConsultantDebug、本文件的 debug 注册、顾问相关的临时代码路径；
 * 全局 `pendingRun_${conversationId}`（SSE）属主线聊天，不在此列除非产品另有决策。
 */
import { computed, nextTick, onActivated, onMounted, onUnmounted, ref, watch } from 'vue'
import { Loading } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import { useChatStore, type ChatConversationListItem } from '@/stores/chatStore'
import { useSessionStore } from '@/stores/sessionStore'
import ChatMessageList from '@/components/chat/ChatMessageList.vue'
import ChatInputBox from '@/components/chat/ChatInputBox.vue'
import {
  fetchAdvisorConversation,
  fetchAdvisorDetail,
  fetchAdvisorList,
  fetchAdvisorWorkflowRuns,
  fetchAdvisorWorkflows,
  fetchAiRun,
  fetchWorkflowRun,
  runWorkflow,
} from '@/api/advisorsApi'
import { createAiRun } from '@/api/aiApi'
import { useMock } from '@/api/config'
import type {
  AdvisorConversationDTO,
  AdvisorConversationMessage,
  AdvisorDetail,
  AdvisorSummary,
  AdvisorWorkflowBinding,
  AdvisorWorkflowRunItem,
  AiRunAnswerPreview,
  WorkflowRunRecordDetail,
} from '@/types/advisor'
import type {
  AiMessage,
  AiWorkspaceMode,
  ConsultantAdvisorAiRunPersist,
  ConsultantWorkflowResultCardPersist,
} from '@/types/ai'
import {
  consultantWorkflowNeedsAutoRefresh,
  useConsultantWorkflowRuntimeStore,
  type ConsultantWorkflowRuntimeSnapshot,
} from '@/stores/consultantWorkflowRuntimeStore'
import { filterConsultantDisplayedMessages } from '@/utils/consultantChatDisplay'
import {
  attachConsultantDebugExportToWindow,
  detachConsultantDebugExportFromWindow,
  registerConsultantDebugExport,
  unregisterConsultantDebugExport,
} from '@/debug/consultantDebugExport'
import { useConsultantChatPinNote } from '@/composables/useConsultantChatPinNote'

/** D-Advisor-08A/08B：仅控制台探测，不参与业务逻辑 */
const ADV_PROBE = '[D-Advisor-08AB probe]'

/** 定位单条解读 run 时把 id 设在此；会标 matchesProbeWatchRunId */
const PROBE_WATCH_AI_RUN_IDS = new Set<unknown>([1778909353004, '1778909353004'])

function messageMatchesProbeWatchRun(m: AiMessage): boolean {
  const r = m.runId
  if (r == null) return false
  if (PROBE_WATCH_AI_RUN_IDS.has(r)) return true
  const n = Number(r)
  return Number.isFinite(n) && PROBE_WATCH_AI_RUN_IDS.has(n)
}

/** consultant_${advisorId} 桶内逐条摊平（不要只打 bucketLen） */
function consultantBucketFlatRows(msgs: AiMessage[]) {
  return msgs.map((m, index) => {
    const ap = (m.consultantAdvisorAiRun?.answerPreview ?? '').trim()
    return {
      index,
      id: m.id,
      localId: m.localId,
      role: m.role,
      contentHead40: (m.content ?? '').slice(0, 40),
      runId: m.runId,
      matchesProbeWatchRunId: messageMatchesProbeWatchRun(m),
      consultantLocalMessagePurpose: m.consultantLocalMessagePurpose ?? null,
      hasWorkflowResultCard: m.consultantWorkflowResult != null,
      consultantAdvisorAiRunStatus: m.consultantAdvisorAiRun?.status ?? null,
      consultantAdvisorAiRunAnswerPreviewEmpty: ap.length === 0,
    }
  })
}

function summarizeMsgsForProbe(msgs: AiMessage[]) {
  return msgs.map((m) => ({
    id: m.id,
    role: m.role,
    runId: m.runId,
    consultantLocalMessagePurpose: m.consultantLocalMessagePurpose,
    wfCard: m.consultantWorkflowResult != null,
    consultantAdvisorAiRunStatus: m.consultantAdvisorAiRun?.status,
    consultantAdvisorAiRunAnswerPreviewEmpty: !(
      (m.consultantAdvisorAiRun?.answerPreview ?? '').trim().length > 0
    ),
    contentHead: (m.content ?? '').slice(0, 40),
  }))
}

/** 问题 A：解释气泡 / 会话选中 / 线程桶是否一致 */
function logInterpretThreadProbe(tag: string) {
  const aid = currentAdvisorIdNum.value
  const threadLid = aid != null ? `consultant_${aid}` : '(no advisor)'
  const sel = chat.selectedConversationLocalId
  const cur = chat.currentMessages
  const bucket = aid != null ? (chat.messagesByConversationId[`consultant_${aid}`] ?? []) : []
  const displayedAdvisorScoped = aid != null
    ? filterConsultantDisplayedMessages(bucket)
    : filterConsultantDisplayedMessages(cur)
  const displayed = displayedAdvisorScoped
  const uInterpret = bucket.filter(
    (m) => m.role === 'user' && /请解读「/.test(m.content ?? '') && /」结果/.test(m.content ?? ''),
  )
  const aExpl = bucket.filter((m) => m.consultantLocalMessagePurpose === 'workflow_explanation')
  const probeHitsInBucket = bucket.filter(messageMatchesProbeWatchRun)
  const probeHitsInVisible = displayed.filter(messageMatchesProbeWatchRun)

  /** 无论你当前在哪个顾问线程，都对 consultant_5 桶打一份快照（静态 key）方便对照 runId */
  const bucketAdvisor5 = chat.messagesByConversationId['consultant_5'] ?? []

  console.log(ADV_PROBE, '[A]', tag, {
    currentAdvisorIdNum: aid,
    selectedConversationLocalId: sel,
    consultantThreadLocalId: threadLid,
    selectedMatchesConsultantBucket: sel === threadLid,
    currentMessagesLength: cur.length,
    consultantBucketLength: bucket.length,
    /** 重点：顾问线程桶内全量摊平 */
    consultantBucketFlatRows: consultantBucketFlatRows(bucket),
    /** 固定 advisorId=5 的线程桶（与其它顾问并行对照 runId） */
    consultant_5_bucketLength: bucketAdvisor5.length,
    consultant_5_bucketFlatRows: consultantBucketFlatRows(bucketAdvisor5),
    probeWatch_runInConsultant_5_bucketCount: bucketAdvisor5.filter(messageMatchesProbeWatchRun).length,
    /** 与 UI 绑定的 currentMessages 经默认欢迎过滤后（对照是否「store 有、列表无」） */
    consultantVisibleFlatRows: consultantBucketFlatRows(displayed),
    probeWatchRunId: [...PROBE_WATCH_AI_RUN_IDS].filter((x) => typeof x === 'number') as number[],
    probeWatch_runInBucketCount: probeHitsInBucket.length,
    probeWatch_runInVisibleDisplayedCount: probeHitsInVisible.length,
    currentMessagesSummaries: summarizeMsgsForProbe(cur),
    consultantBucketSummaries: summarizeMsgsForProbe(bucket),
    workflowExplanationHint: {
      userInterpretPhraseCount: uInterpret.length,
      assistantPurposeWorkflowExplanationCount: aExpl.length,
      pairLikelyPresent: uInterpret.length > 0 && aExpl.length > 0,
    },
  })
}

/** 问题 B：工作流卡片 Pinia / 刷新 / GET */
function logWorkflowRuntimeProbe(
  tag: string,
  advisorId: number,
  extra?: Record<string, unknown>,
) {
  const s = consultantWfRuntime.snapshotForAdvisor(advisorId)
  const needRefresh = s ? consultantWorkflowNeedsAutoRefresh(s) : false
  console.log(ADV_PROBE, '[B]', tag, {
    advisorId,
    workflowRunId: s?.workflowRunId,
    runId: s?.runId,
    status: s?.status,
    resultSummaryEmpty: !((s?.resultSummary ?? '').trim().length > 0),
    answerPreviewEmpty: !((s?.answerPreview ?? '').trim().length > 0),
    consultantWorkflowNeedsAutoRefresh: needRefresh,
    refreshSpinnerWorkflowRunId: consultantWorkflowRefreshingWorkflowRunId.value,
    ...extra,
  })
}

/** 与会话主线「msgId」错开区间的本地 id（仅顾问工作台对话） */
let consultantHarnessMsgInc = 5_901_001

function nextConsultantHarnessMsgNumericId(): number {
  consultantHarnessMsgInc += 1
  return consultantHarnessMsgInc
}

const chat = useChatStore()
const session = useSessionStore()
const consultantWfRuntime = useConsultantWorkflowRuntimeStore()
const route = useRoute()
const router = useRouter()
const consultantBodyScrollRef = ref<HTMLElement | null>(null)

/** D-Advisor-07A：同一 runId 仅一条 AiRun GET 轮询；切顾问 / 卸载时清理 */
const consultantAiRunPollClearByRunId = new Map<number, () => void>()

const advisorsList = ref<AdvisorSummary[]>([])
const listLoading = ref(true)
const listError = ref<string | null>(null)

const currentAdvisorIdNum = ref<number | null>(null)
const advisorDetail = ref<AdvisorDetail | null>(null)
const workflows = ref<AdvisorWorkflowBinding[]>([])
const detailLoading = ref(false)
const workflowsLoading = ref(false)

/** D-Advisor-05：每条带 answerPreview 的助手消息后展示前 2 条可用绑定（非 LLM） */
const consultantRecommendedWorkflows = computed(() =>
  workflows.value.filter((w) => w.enabled !== false).slice(0, 2),
)

const workflowSuggestionBusy = computed(
  () =>
    workflowSubmitting.value ||
    workflowsLoading.value ||
    currentAdvisorIdNum.value == null,
)

const workflowSubmitting = ref(false)

const advisorHarnessSubmitting = ref(false)

const recentRuns = ref<AdvisorWorkflowRunItem[]>([])
const recentRunsLoading = ref(false)
/** D-Advisor-07：右侧「最近运行」点击拉详情时防抖 */
const recentRunHydratingWorkflowRunId = ref<number | null>(null)

/**
 * D-Advisor-08AB：必须严格来自当前顾问线程桶 `consultant_${id}`，
 * 避免 selectedConversationLocalId 瞬态不一致时串台；仅过滤残留默认欢迎语。
 */
const consultantDisplayedMessages = computed(() => {
  const aid = currentAdvisorIdNum.value
  if (aid == null) return []
  const lid = `consultant_${aid}`
  const raw = chat.messagesByConversationId[lid] ?? []
  return filterConsultantDisplayedMessages(raw)
})

/** 「刷新」与 Pinia hydrate 对齐到当前 workflowRunId 的卡片 */
const consultantWorkflowRefreshingWorkflowRunId = ref<number | null>(null)

const currentSummary = computed(() =>
  advisorsList.value.find((a) => a.id === currentAdvisorIdNum.value) ?? null,
)

const displayName = computed(
  () => advisorDetail.value?.name ?? currentSummary.value?.name ?? '业务顾问',
)

const displaySubtitle = computed(
  () => advisorDetail.value?.subtitle ?? currentSummary.value?.subtitle ?? '',
)

/** 正文说明（不与 subtitle 重复优先使用 description） */
const displayBody = computed(() => {
  const d = (advisorDetail.value?.description ?? currentSummary.value?.description ?? '').trim()
  if (d) return d
  if (!displaySubtitle.value && !detailLoading.value) return '请选择左侧顾问开始对话。'
  return ''
})

const capabilities = computed(() => advisorDetail.value?.capabilities ?? [])

const exampleQuestions = computed(() => advisorDetail.value?.exampleQuestions ?? [])

const inputPlaceholder = computed(() => `问${displayName.value}…`)

const mode = computed({
  get: () => chat.workspaceMode,
  set: (v: AiWorkspaceMode) => chat.setWorkspaceMode(v),
})

const busy = computed(
  () =>
    advisorHarnessSubmitting.value ||
    chat.streamingAssistantId !== null ||
    chat.runLoading ||
    chat.currentRunId !== null,
)

const { pinningMessageIds, savingNoteMessageIds, handlePin, handleSaveNote } =
  useConsultantChatPinNote()

function advisorConversationFetchParams() {
  return {
    userId: session.userId,
    ...(session.departmentId !== 0 ? { departmentId: session.departmentId } : {}),
    ...(session.distributerId !== 0 ? { distributerId: session.distributerId } : {}),
    ...(session.scopeMode !== undefined ? { scopeMode: session.scopeMode } : {}),
  }
}

function consultantBackendTimestampToIso(raw?: string): string {
  const s = raw?.trim()
  if (!s) return new Date().toISOString()
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(s) ? s.replace(' ', 'T') : s
  const d = new Date(normalized)
  if (!Number.isNaN(d.getTime())) return d.toISOString()
  return new Date().toISOString()
}

/** GET /api/ai/advisors/{id}/conversation 单条 → ChatMessageList AiMessage */
function mapAdvisorConversationDtoToAiMessage(
  m: AdvisorConversationMessage,
  advisorId: number,
  conversationId: number,
): AiMessage {
  const role = m.role === 'user' ? 'user' : 'assistant'
  const createdAt = consultantBackendTimestampToIso(m.createdAt ?? m.createTime)
  const updatedRaw = m.updatedAt ?? m.updateTime
  const updatedAt = updatedRaw?.trim()
    ? consultantBackendTimestampToIso(updatedRaw)
    : undefined

  const runRaw = m.runId
  const runIdNum = runRaw != null ? Number(runRaw) : NaN

  const msg: AiMessage = {
    id: m.messageId,
    localId: crypto.randomUUID(),
    messageId: m.messageId,
    messageType: m.messageType,
    role,
    content: m.content ?? '',
    createdAt,
    updatedAt,
    status: m.status,
    pinned: m.pinned,
    pinId: m.pinId ?? null,
    noted: m.noted,
    noteId: m.noteId ?? null,
    conversationIdSnapshot: conversationId,
  }

  if (runRaw != null && Number.isFinite(runIdNum)) {
    msg.runId = runIdNum
  }

  if (role === 'assistant' && msg.runId != null) {
    const st = (m.status ?? '').trim().toUpperCase()
    const body = (msg.content ?? '').trim()
    if (
      body.length > 0 &&
      (st === '' || st === 'COMPLETED' || st === 'SUCCESS' || st === 'DONE')
    ) {
      msg.consultantAdvisorAiRun = {
        advisorId,
        status: m.status,
        answerPreview: body,
        updatedAt: updatedAt ?? createdAt,
      }
    }
  }

  const uc = msg.content ?? ''
  if (role === 'user' && /请解读「/.test(uc) && /」结果/.test(uc)) {
    msg.consultantLocalMessagePurpose = 'workflow_explanation'
  }

  return msg
}

/**
 * 后端 messages 为准合并入线程：保留 workflow_result 卡片与进行中的 harness 尾部。
 */
function getConsultantPendingDialogueSuffix(dialogue: AiMessage[]): AiMessage[] {
  if (!dialogue.length) return []
  const last = dialogue[dialogue.length - 1]
  if (last.consultantWorkflowResult != null) return []

  const preview = (last.consultantAdvisorAiRun?.answerPreview ?? last.content ?? '').trim()
  const contentTrim = (last.content ?? '').trim()
  const st = (last.status ?? '').trim().toUpperCase()

  const assistantLooksIncomplete =
    last.role === 'assistant' &&
    (last.messageId == null ||
      !Number.isFinite(Number(last.messageId)) ||
      Number(last.messageId) <= 0) &&
    (advisorHarnessSubmitting.value ||
      contentTrim === '正在分析…' ||
      contentTrim === '正在解读…' ||
      preview.length === 0 ||
      st === 'RUNNING' ||
      st === 'PENDING' ||
      st === 'QUEUED')

  if (!assistantLooksIncomplete) return []

  let i = dialogue.length - 1
  while (i >= 0) {
    if (dialogue[i].role === 'user') return dialogue.slice(i)
    i -= 1
  }
  return [last]
}

function mergeAdvisorConversationIntoStore(
  advisorId: number,
  dto: AdvisorConversationDTO,
  threadTitle: string,
): void {
  const lid = `consultant_${advisorId}`
  chat.ensureConsultantThread(String(advisorId), threadTitle)

  const row = chat.conversationList.find((c) => c.localId === lid)
  if (!row) return

  row.serverConversationId = dto.conversationId
  const titleFromApi = dto.title?.trim()
  if (titleFromApi) row.title = titleFromApi

  const existing = chat.messagesByConversationId[lid] ?? []
  const wfCards = existing.filter((m) => m.consultantWorkflowResult != null)
  const dialogue = existing.filter((m) => !m.consultantWorkflowResult)
  const pendingSuffix = getConsultantPendingDialogueSuffix(dialogue)

  const historyMapped = dto.messages.map((bm) =>
    mapAdvisorConversationDtoToAiMessage(bm, advisorId, dto.conversationId),
  )

  chat.messagesByConversationId[lid] = [...historyMapped, ...wfCards, ...pendingSuffix]
}

async function ensureConsultantAdvisorConversationId(
  advisorId: number,
  row: ChatConversationListItem,
): Promise<number | undefined> {
  if (row.serverConversationId != null) return row.serverConversationId
  if (!session.hasRealAiContext) return undefined
  try {
    const dto = await fetchAdvisorConversation(advisorId, advisorConversationFetchParams())
    const t =
      displayName.value.trim() ||
      advisorsList.value.find((a) => a.id === advisorId)?.name?.trim() ||
      `顾问 ${advisorId}`
    mergeAdvisorConversationIntoStore(advisorId, dto, t)
    return row.serverConversationId ?? undefined
  } catch (e) {
    console.error('[consultants] ensureConsultantAdvisorConversationId', e)
    return undefined
  }
}

function bridgedWorkflowRunIdToAiRun(runId?: string | number | null): runId is string | number {
  if (runId == null) return false
  if (typeof runId === 'number') return Number.isFinite(runId)
  return String(runId).trim().length > 0
}

/**
 * D-Advisor-07：GET 明细或列表行若带 advisorId，必须与当前所选顾问一致，避免串台。
 */
function assertWorkflowRunBelongsCurrentAdvisor(
  currentAdvisorId: number,
  wfDetail: WorkflowRunRecordDetail,
  listRow: AdvisorWorkflowRunItem,
): boolean {
  const da = wfDetail.advisorId
  if (typeof da === 'number' && Number.isFinite(da) && da !== currentAdvisorId) {
    ElMessage.warning('该工作流运行记录不属于当前顾问，无法在此还原。')
    return false
  }
  const ra = listRow.advisorId
  if (typeof ra === 'number' && Number.isFinite(ra) && ra !== currentAdvisorId) {
    ElMessage.warning('该运行记录不属于当前顾问，无法在此还原。')
    return false
  }
  return true
}

function advisorTitleHint(advisorId: number): string {
  const nm = advisorsList.value.find((a) => a.id === advisorId)?.name?.trim()
  return nm?.length ? nm : `顾问 ${advisorId}`
}

/** GET /ai/runs 若显式带回 advisorId，必须与当前线程顾问一致（防采购/老板串台） */
function aiRunAdvisorMatchesThread(snap: AiRunAnswerPreview, advisorThreadId: number): boolean {
  if (typeof snap.advisorId !== 'number' || !Number.isFinite(snap.advisorId)) return true
  return snap.advisorId === advisorThreadId
}

function snapshotToCardPersist(
  advisorId: number,
  s: ConsultantWorkflowRuntimeSnapshot,
): ConsultantWorkflowResultCardPersist {
  const conversationIdRaw = s.conversationId
  let conversationId: string | number | undefined
  if (typeof conversationIdRaw === 'number' && Number.isFinite(conversationIdRaw)) {
    conversationId = conversationIdRaw
  } else if (
    typeof conversationIdRaw === 'string' &&
    conversationIdRaw.trim().length > 0
  ) {
    conversationId = conversationIdRaw.trim()
  }
  return {
    advisorId,
    workflowId: s.workflowId,
    workflowName: s.workflowName,
    workflowRunId: s.workflowRunId,
    runId: s.runId,
    conversationId,
    status: s.status,
    resultSummary: s.resultSummary,
    errorMessage: s.errorMessage,
    finishedAt: s.finishedAt,
    answerPreview: (s.answerPreview ?? '').trim() || undefined,
    workflowRuntimeSyncedAt: s.updatedAt,
    workflowGetSyncedAt: s.workflowGetSyncedAt,
  }
}

function consultantWorkflowCardMatchesSnapshot(
  c: ConsultantWorkflowResultCardPersist | undefined,
  s: ConsultantWorkflowRuntimeSnapshot,
): boolean {
  if (!c) return false
  if (s.workflowRunId != null && c.workflowRunId != null) {
    if (Number(c.workflowRunId) === Number(s.workflowRunId)) return true
  }
  if (s.runId != null && c.runId != null && String(c.runId) === String(s.runId)) return true
  return false
}

function upsertConsultantWorkflowResultCardFromPinia(advisorId: number): void {
  const s = consultantWfRuntime.snapshotForAdvisor(advisorId)
  const lid = `consultant_${advisorId}`
  if (!s || (s.workflowRunId == null && s.runId == null)) return

  chat.ensureConsultantThread(String(advisorId), displayName.value)

  if (!chat.messagesByConversationId[lid]) chat.messagesByConversationId[lid] = []
  const msgs = chat.messagesByConversationId[lid]

  const payload = snapshotToCardPersist(advisorId, s)

  let patchedAny = false
  for (const m of msgs) {
    const c = m.consultantWorkflowResult
    if (!consultantWorkflowCardMatchesSnapshot(c, s)) continue
    patchedAny = true
    m.consultantWorkflowResult = { ...(c ?? {}), ...payload }
  }

  if (patchedAny) return

  msgs.push({
    id: nextConsultantHarnessMsgNumericId(),
    localId: crypto.randomUUID(),
    role: 'assistant',
    content: '',
    createdAt: new Date().toISOString(),
    consultantWorkflowResult: { ...payload },
  })
}

function applyWorkflowDetailToCardPayload(
  p: ConsultantWorkflowResultCardPersist,
  detail: WorkflowRunRecordDetail,
  advisorFallback: number,
  answerPreviewMerged?: string,
): void {
  p.advisorId = advisorFallback
  const wid = detail.workflowRunId
  if (wid != null) p.workflowRunId = wid
  if (detail.workflowId != null) p.workflowId = detail.workflowId
  const name = (detail.workflowName ?? '').trim()
  if (name.length) p.workflowName = name
  if (detail.status !== undefined && String(detail.status).trim() !== '') {
    p.status = String(detail.status).trim()
  }
  if (detail.resultSummary !== undefined) p.resultSummary = detail.resultSummary
  if (detail.finishedAt !== undefined) p.finishedAt = detail.finishedAt
  if (detail.errorMessage !== undefined) p.errorMessage = detail.errorMessage
  if (detail.runId !== undefined && detail.runId !== null) p.runId = detail.runId
  if (detail.conversationId !== undefined) p.conversationId = detail.conversationId
  p.workflowGetSyncedAt = Date.now()
  p.workflowRuntimeSyncedAt = Date.now()
  const ap = (answerPreviewMerged ?? '').trim()
  if (ap.length > 0) p.answerPreview = ap
}

/** 单个 workflow_run 拉到对话卡片 + 可选同步 Pinia（当与当前快照 id 一致时） */
async function syncWorkflowRunDetailToChat(
  advisorId: number,
  wfRunId: number,
): Promise<void> {
  const detail = await fetchWorkflowRun(wfRunId)

  let ap = ''
  if (bridgedWorkflowRunIdToAiRun(detail.runId)) {
    try {
      const d = await fetchAiRun(detail.runId!)
      ap = (d.answerPreview ?? '').trim()
    } catch {
      /* 桥接预览失败仍可展示 workflow_run 本体 */
    }
  }

  const snap = consultantWfRuntime.snapshotForAdvisor(advisorId)
  const piniaMatches = snap?.workflowRunId === wfRunId

  if (piniaMatches) {
    consultantWfRuntime.patchAfterSuccessfulWorkflowFetch(advisorId, detail)
    if (ap.length > 0) consultantWfRuntime.patchAfterAiRunAnswerPreview(advisorId, ap)
    upsertConsultantWorkflowResultCardFromPinia(advisorId)
  } else {
    const lid = `consultant_${advisorId}`
    const msgs = chat.messagesByConversationId[lid]
    if (msgs?.length) {
      for (const m of msgs) {
        const c = m.consultantWorkflowResult
        if (c?.workflowRunId === wfRunId) {
          const merged = { ...(c ?? {}) }
          applyWorkflowDetailToCardPayload(merged, detail, advisorId, ap)
          m.consultantWorkflowResult = merged
        }
      }
    }
  }
}

async function refreshConsultantWorkflowExecution(advisorId: number): Promise<void> {
  const snap = consultantWfRuntime.snapshotForAdvisor(advisorId)
  logWorkflowRuntimeProbe('[B] refresh workflow execution: entering', advisorId)

  const probeFlags = { getWorkflowRunHttp: false, getAiRunHttp: false }

  if (!snap) {
    logWorkflowRuntimeProbe('[B] refresh workflow execution: aborted (no pinia snapshot)', advisorId)
    return
  }
  const wfId = snap.workflowRunId
  const rid = snap.runId
  if (wfId == null && rid == null) {
    logWorkflowRuntimeProbe(
      '[B] refresh workflow execution: aborted (snapshot has no workflowRunId nor bridged ai runId)',
      advisorId,
    )
    return
  }

  consultantWorkflowRefreshingWorkflowRunId.value = wfId ?? null

  try {
    const tasks: Promise<void>[] = []
    if (wfId != null) {
      tasks.push(
        (async () => {
          try {
            const detail = await fetchWorkflowRun(wfId)
            probeFlags.getWorkflowRunHttp = true
            consultantWfRuntime.patchAfterSuccessfulWorkflowFetch(advisorId, detail)
          } catch (e) {
            console.error('[consultants] consultant workflow GET workflow-runs', e)
          }
        })(),
      )
    }

    if (rid != null) {
      tasks.push(
        (async () => {
          try {
            const d = await fetchAiRun(rid)
            probeFlags.getAiRunHttp = true
            consultantWfRuntime.patchAfterAiRunAnswerPreview(
              advisorId,
              (d.answerPreview ?? '').trim(),
            )
          } catch (e) {
            console.error('[consultants] consultant workflow GET ai/runs preview', e)
          }
        })(),
      )
    }

    await Promise.all(tasks)

    upsertConsultantWorkflowResultCardFromPinia(advisorId)
    scrollChatToBottom()
    logWorkflowRuntimeProbe('[B] refresh workflow execution: finished refresh path', advisorId, {
      didGET_workflowRuns: probeFlags.getWorkflowRunHttp,
      didGET_aiRuns: probeFlags.getAiRunHttp,
      note: 'single refresh pass (Promise.all), not a repeating poll timer',
    })
  } finally {
    consultantWorkflowRefreshingWorkflowRunId.value = null
  }
}

async function hydrateConsultantWorkflowExecution(advisorId: number): Promise<void> {
  const sBefore = consultantWfRuntime.snapshotForAdvisor(advisorId)
  logWorkflowRuntimeProbe('[B] hydrate workflow execution: entering', advisorId, {
    piniaWorkflowRunId: sBefore?.workflowRunId,
    piniaRunId: sBefore?.runId,
  })

  const s = consultantWfRuntime.snapshotForAdvisor(advisorId)
  if (!s || (s.workflowRunId == null && s.runId == null)) {
    logWorkflowRuntimeProbe('[B] hydrate workflow execution: nothing to hydrate', advisorId)
    return
  }

  upsertConsultantWorkflowResultCardFromPinia(advisorId)
  scrollChatToBottom()
  logWorkflowRuntimeProbe('[B] hydrate workflow execution: after upsert consultant card', advisorId)

  const latest = consultantWfRuntime.snapshotForAdvisor(advisorId)
  if (latest && consultantWorkflowNeedsAutoRefresh(latest)) {
    logWorkflowRuntimeProbe('[B] hydrate workflow execution: triggering autoRefresh', advisorId)
    await refreshConsultantWorkflowExecution(advisorId)
  }
  upsertConsultantWorkflowResultCardFromPinia(advisorId)
  logWorkflowRuntimeProbe('[B] hydrate workflow execution: done', advisorId)
}

async function onConsultantWorkflowCardRefresh(message: AiMessage): Promise<void> {
  const wfId = message.consultantWorkflowResult?.workflowRunId
  const aid = currentAdvisorIdNum.value
  if (aid == null || wfId == null) return

  consultantWorkflowRefreshingWorkflowRunId.value = wfId
  try {
    await syncWorkflowRunDetailToChat(aid, wfId)
    scrollChatToBottom()
  } catch (e) {
    console.error('[consultants] workflow card refresh', e)
    ElMessage.error(e instanceof Error ? e.message : '刷新失败')
  } finally {
    consultantWorkflowRefreshingWorkflowRunId.value = null
  }
}

/** 终态：无 answerPreview 时用固定提示，不在前台杜撰正文 */
const CONSULTANT_AI_RUN_TERMINAL_STATUSES = new Set([
  'COMPLETED',
  'SUCCESS',
  'DONE',
  'FAILED',
  'ERROR',
  'CANCELLED',
])

function normalizeConsultantAiRunStatus(status: string | undefined): string {
  return (status ?? '').trim().toUpperCase()
}

function consultantAiRunSnapshotIsTerminal(snapshot: AiRunAnswerPreview): boolean {
  return CONSULTANT_AI_RUN_TERMINAL_STATUSES.has(normalizeConsultantAiRunStatus(snapshot.status))
}

/** 仍需轮询 GET /ai/runs/{id}：无正文且非终态 */
function consultantAiRunSnapshotNeedsPolling(snapshot: AiRunAnswerPreview): boolean {
  const p = (snapshot.answerPreview ?? '').trim()
  if (p.length > 0) return false
  return !consultantAiRunSnapshotIsTerminal(snapshot)
}

function consultantAiRunTerminalFallbackBubble(_snapshot: AiRunAnswerPreview): string {
  return '已发起分析，可稍后刷新。'
}

function stopConsultantAiRunPoll(runId?: number): void {
  if (runId === undefined) {
    for (const clear of consultantAiRunPollClearByRunId.values()) clear()
    consultantAiRunPollClearByRunId.clear()
    return
  }
  const fn = consultantAiRunPollClearByRunId.get(runId)
  if (fn) {
    fn()
    consultantAiRunPollClearByRunId.delete(runId)
  }
}

/**
 * AiRun 异步：首轮 GET 后若仍无 answerPreview，定时拉直至终态或非空预览（bounded，不接 SSE）。
 */
function pollConsultantAiRunUntilReady(opts: {
  runId: number
  advisorIdAtStart: number
  assistantNumericId: number
  onFinished?: () => void
}): void {
  stopConsultantAiRunPoll(opts.runId)

  const delayMs = 2000
  const maxAttempts = 12

  let attempt = 0
  let timeoutId: ReturnType<typeof setTimeout> | undefined
  let cancelled = false
  let cleared = false

  const finalize = (): void => {
    if (cleared) return
    cleared = true
    cancelled = true
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId)
      timeoutId = undefined
    }
    consultantAiRunPollClearByRunId.delete(opts.runId)
    opts.onFinished?.()
  }

  consultantAiRunPollClearByRunId.set(opts.runId, finalize)

  function scheduleNext(): void {
    if (cancelled) return
    timeoutId = setTimeout(() => {
      timeoutId = undefined
      void pollTick()
    }, delayMs)
  }

  async function pollTick(): Promise<void> {
    if (
      cancelled ||
      cleared ||
      currentAdvisorIdNum.value !== opts.advisorIdAtStart
    ) {
      finalize()
      return
    }

    attempt += 1

    try {
      const snapshot = await fetchAiRun(opts.runId)
      const lid = `consultant_${opts.advisorIdAtStart}`
      const msgs = chat.messagesByConversationId[lid]
      const target = msgs?.find(
        (m) => m.id === opts.assistantNumericId && m.role === 'assistant',
      )
      if (target != null) {
        applyConsultantAdvisorSnapshot(target, opts.advisorIdAtStart, snapshot)
        logInterpretThreadProbe(
          `[A] pollConsultantAiRun: merged GET run=${opts.runId} previewEmpty=${!(snapshot.answerPreview ?? '').trim()}`,
        )
      } else {
        patchAssistantForRun(opts.runId, snapshot)
        logInterpretThreadProbe(
          `[A] pollConsultantAiRun: patchAssistantForRun run=${opts.runId} previewEmpty=${!(snapshot.answerPreview ?? '').trim()}`,
        )
      }

      scrollChatToBottom()

      const needMore = consultantAiRunSnapshotNeedsPolling(snapshot)
      if (!needMore || attempt >= maxAttempts) {
        finalize()
        return
      }
      scheduleNext()
    } catch (e) {
      console.warn('[consultants] consultant AiRun poll GET', opts.runId, e)
      if (attempt >= maxAttempts) {
        finalize()
        return
      }
      scheduleNext()
    }
  }

  scheduleNext()
}

function scrollChatToBottom() {
  nextTick(() => {
    const el = consultantBodyScrollRef.value
    if (!el) return
    el.scrollTop = el.scrollHeight
  })
}

/** 发往 POST /api/ai/runs 的正文（用户气泡仅展示简述） */
function buildWorkflowInterpretConsultantApiMessage(
  workflowName: string,
  resultSummary: string,
): string {
  const wf = workflowName.trim() || '工作流'
  const body = resultSummary.trim()
  return (
    `请你作为当前业务顾问，解释下面这个工作流结果，并告诉我下一步应该重点看什么。\n\n` +
    `【工作流】\n${wf}\n\n` +
    `【结果】\n${body}\n\n` +
    `要求：\n` +
    `- 用老板/业务人员能听懂的话解释\n` +
    `- 不要重复堆数字\n` +
    `- 给出 2-3 个下一步建议\n` +
    `- 如果需要继续分析，可以建议运行相关工作流`
  )
}

async function sendConsultantHarnessAiRunRound(options: {
  userBubbleShort: string
  apiMessage: string
  assistantPlaceholder: string
  closeSseReason?: string
  /** workflow 解读等非普通追问；写入消息便于 hydrate 与排查 */
  consultantLocalPurpose?: string
}): Promise<void> {
  const {
    userBubbleShort,
    apiMessage,
    assistantPlaceholder,
    closeSseReason = 'consultant_advisor:message:no_sse',
    consultantLocalPurpose,
  } = options

  const bubble = userBubbleShort.trim()
  const msgPayload = apiMessage.trim()
  const aid = currentAdvisorIdNum.value
  if (!bubble || !msgPayload || aid == null) return

  chat.closeSseLocal(closeSseReason)

  if (!useMock && !session.hasRealAiContext) {
    ElMessage.error(
      '请在 .env 中配置部门或集团上下文（departmentId / distributerId）、VITE_USE_MOCK 与 VITE_API_BASE 后重启 dev。',
    )
    return
  }

  const localKey = `consultant_${aid}`
  chat.ensureConsultantThread(String(aid), displayName.value)

  const row = chat.conversationList.find((c) => c.localId === localKey)
  if (!row) return

  if (!useMock && session.hasRealAiContext) {
    const ensured = await ensureConsultantAdvisorConversationId(aid, row)
    if (ensured == null) {
      ElMessage.error('无法加载顾问会话，请稍后重试')
      return
    }
  }

  if (!chat.messagesByConversationId[localKey]) {
    chat.messagesByConversationId[localKey] = []
  }

  chat.clearSteps()

  const msgs = chat.messagesByConversationId[localKey]

  const now = new Date().toISOString()
  msgs.push({
    id: nextConsultantHarnessMsgNumericId(),
    localId: crypto.randomUUID(),
    role: 'user',
    content: bubble,
    createdAt: now,
    conversationIdSnapshot: row.serverConversationId ?? null,
  })
  chat.bumpConversationTitle(row, bubble)
  row.updatedAt = now

  const assistantMsg: AiMessage = {
    id: nextConsultantHarnessMsgNumericId(),
    localId: crypto.randomUUID(),
    role: 'assistant',
    content: assistantPlaceholder,
    createdAt: new Date().toISOString(),
    turnUserMessage: bubble,
    runConversationId:
      typeof row.serverConversationId === 'number' ? row.serverConversationId : undefined,
    ...(consultantLocalPurpose != null && consultantLocalPurpose.trim() !== ''
      ? { consultantLocalMessagePurpose: consultantLocalPurpose.trim() }
      : {}),
  }
  msgs.push(assistantMsg)

  logInterpretThreadProbe('[A] harness: after enqueue user + assistant placeholders')

  advisorHarnessSubmitting.value = true
  scrollChatToBottom()

  /** POST+GET 后若仍需轮询，由 poll 收尾释放 submitting */
  let releaseSubmittingViaPoll = false

  try {
    const existingServerCid =
      row.serverConversationId != null ? row.serverConversationId : undefined

    const result = await createAiRun({
      ...(existingServerCid !== undefined ? { conversationId: existingServerCid } : {}),
      ...(session.scopeMode !== undefined ? { scopeMode: session.scopeMode } : {}),
      userId: session.userId,
      departmentId: session.departmentId,
      distributerId: session.distributerId,
      advisorId: aid,
      message: msgPayload,
    })

    if (typeof result.conversationId === 'number') {
      row.serverConversationId = result.conversationId
    }

    const { runId } = result
    assistantMsg.runId = runId
    assistantMsg.runConversationId =
      typeof result.conversationId === 'number'
        ? result.conversationId
        : assistantMsg.runConversationId

    const persistAtPost = new Date().toISOString()
    assistantMsg.updatedAt = persistAtPost
    assistantMsg.consultantAdvisorAiRun = {
      advisorId: aid,
      updatedAt: persistAtPost,
    }

    logInterpretThreadProbe('[A] harness: POST /api/ai/runs OK (before first GET ai/runs)')

    const snapshot = await fetchAiRun(runId)
    applyConsultantAdvisorSnapshot(assistantMsg, aid, snapshot)

    logInterpretThreadProbe(
      `[A] harness: after GET /api/ai/runs/{runId} apply (previewEmpty=${!(
        snapshot.answerPreview ?? ''
      ).trim()})`,
    )

    console.log('[consultants][harness POST+GET]', {
      runId: snapshot.runId ?? runId,
      advisorId: snapshot.advisorId,
      status: snapshot.status,
      answerPreview: snapshot.answerPreview,
    })

    scrollChatToBottom()

    releaseSubmittingViaPoll = consultantAiRunSnapshotNeedsPolling(snapshot)
    if (releaseSubmittingViaPoll) {
      pollConsultantAiRunUntilReady({
        runId,
        advisorIdAtStart: aid,
        assistantNumericId: assistantMsg.id,
        onFinished: () => {
          advisorHarnessSubmitting.value = false
        },
      })
    }
  } catch (e) {
    assistantMsg.content = `请求失败：${e instanceof Error ? e.message : String(e)}`
    ElMessage.error(assistantMsg.content)
  } finally {
    if (!releaseSubmittingViaPoll) advisorHarnessSubmitting.value = false
    scrollChatToBottom()
  }
}

async function onConsultantWorkflowCardInterpret(m: AiMessage): Promise<void> {
  const cr = m.consultantWorkflowResult
  logInterpretThreadProbe('[A] interpret-click: handler entered (workflow card)')
  if (cr == null) return
  const aid = currentAdvisorIdNum.value
  if (aid == null || advisorHarnessSubmitting.value) return

  const st = (cr.status ?? '').trim().toUpperCase()
  const sum = (cr.resultSummary ?? '').trim()
  if ((st !== 'COMPLETED' && st !== 'SUCCESS') || sum.length === 0) return

  const wfName = (cr.workflowName ?? '').trim() || '工作流'
  logInterpretThreadProbe('[A] interpret-click: before sendConsultantHarnessAiRunRound')
  await sendConsultantHarnessAiRunRound({
    userBubbleShort: `请解读「${wfName}」结果`,
    apiMessage: buildWorkflowInterpretConsultantApiMessage(wfName, sum),
    assistantPlaceholder: '正在解读…',
    closeSseReason: 'consultant_advisor:workflow_interpret:no_sse',
    consultantLocalPurpose: 'workflow_explanation',
  })
}

function consultantHarnessNeedsGetForMessage(m: AiMessage): boolean {
  if (m.runId == null) return false
  const snap = m.consultantAdvisorAiRun
  if (!snap) return true
  const preview = (snap.answerPreview ?? '').trim()
  if (preview.length === 0) return true
  const st = (snap.status ?? '').toUpperCase()
  return st === 'RUNNING'
}

function detailFromConsultantAssistant(m: AiMessage, advisorFallbackId: number): AiRunAnswerPreview {
  const p = m.consultantAdvisorAiRun
  const ridRaw = m.runId
  const rid =
    typeof ridRaw === 'number'
      ? ridRaw
      : ridRaw != null && Number.isFinite(Number(ridRaw))
        ? Number(ridRaw)
        : undefined
  const advisorId =
    typeof p?.advisorId === 'number' && Number.isFinite(p.advisorId) ? p.advisorId : advisorFallbackId
  return {
    runId: rid,
    advisorId,
    status: p?.status ?? undefined,
    answerPreview: p?.answerPreview ?? undefined,
  }
}

/** 写入助手消息上的快照 + 气泡（真实 GET/persist，不作假结论） */
function applyConsultantAdvisorSnapshot(
  m: AiMessage,
  advisorThreadId: number,
  snap: AiRunAnswerPreview,
) {
  if (!aiRunAdvisorMatchesThread(snap, advisorThreadId)) {
    console.warn('[consultants] skip AiRun snapshot: advisorId mismatch vs thread', {
      threadAdvisorId: advisorThreadId,
      runAdvisorId: snap.advisorId,
      runId: snap.runId,
    })
    return
  }

  const now = new Date().toISOString()
  m.updatedAt = now
  let advisorIdForPersist = advisorThreadId
  if (typeof snap.advisorId === 'number' && Number.isFinite(snap.advisorId)) {
    advisorIdForPersist = snap.advisorId
  }
  const persist: ConsultantAdvisorAiRunPersist = {
    advisorId: advisorIdForPersist,
    status: snap.status,
    answerPreview: snap.answerPreview,
    updatedAt: now,
  }
  m.consultantAdvisorAiRun = persist

  const preview = (snap.answerPreview ?? '').trim()
  if (preview.length > 0) {
    m.content = preview
    return
  }
  if (consultantAiRunSnapshotIsTerminal(snap)) {
    m.content = consultantAiRunTerminalFallbackBubble(snap)
    return
  }
  /* RUNNING / 未标记终态：保留「正在分析…」「正在解读…」等占位 */
}

function patchAssistantForRun(runIdNum: number, snapshot: AiRunAnswerPreview): void {
  const aid = currentAdvisorIdNum.value
  if (aid == null) return
  const lid = `consultant_${aid}`
  const msgs = chat.messagesByConversationId[lid]
  if (!msgs) return
  const targetNum = Number(runIdNum)
  for (let i = msgs.length - 1; i >= 0; i--) {
    const m = msgs[i]
    const rm = m.runId
    const same =
      rm === targetNum ||
      (rm != null && Number.isFinite(Number(rm)) && Number(rm) === targetNum)
    if (m.role === 'assistant' && same) {
      applyConsultantAdvisorSnapshot(m, aid, snapshot)
      return
    }
  }
}

async function hydrateConsultantAdvisorHarness(advisorId: number) {
  const lid = `consultant_${advisorId}`
  const msgs = chat.messagesByConversationId[lid]
  logInterpretThreadProbe(
    `[A] hydrateConsultantAdvisorHarness: entering bucketLen=${msgs?.length ?? 0} (${lid})`,
  )

  if (!msgs?.length) {
    logInterpretThreadProbe('[A] hydrateConsultantAdvisorHarness: abort (empty bucket)')
    return
  }

  /** 工作流卡片与带 runId 的顾问 AiRun（含 workflow 解读）统一补齐，避免只靠「最后一条」漏 hydrate */
  const harnessAssistants = msgs.filter((m) => {
    if (m.role !== 'assistant' || m.runId == null || m.consultantWorkflowResult != null)
      return false
    const n = typeof m.runId === 'number' ? m.runId : Number(m.runId)
    return Number.isFinite(n)
  })

  const ordered = [...harnessAssistants]
  ordered.sort((a, b) => {
    const na = typeof a.id === 'number' ? a.id : Number(a.id)
    const nb = typeof b.id === 'number' ? b.id : Number(b.id)
    return na - nb
  })

  for (const assist of ordered) {
    const runRaw = assist.runId
    const runNum = typeof runRaw === 'number' ? runRaw : Number(runRaw)
    if (!Number.isFinite(runNum)) continue

    if (consultantHarnessNeedsGetForMessage(assist)) {
      try {
        const snap = await fetchAiRun(runNum)
        if (!aiRunAdvisorMatchesThread(snap, advisorId)) {
          console.warn('[consultants] hydrate GET skipped advisor mismatch', {
            runNum,
            snapAdvisorId: snap.advisorId,
            threadAdvisorId: advisorId,
          })
          continue
        }
        applyConsultantAdvisorSnapshot(assist, advisorId, snap)
        if (
          consultantAiRunSnapshotNeedsPolling(snap) &&
          assist.id != null &&
          Number.isFinite(runNum)
        ) {
          pollConsultantAiRunUntilReady({
            runId: runNum,
            advisorIdAtStart: advisorId,
            assistantNumericId: assist.id,
          })
        }
      } catch (e) {
        console.error('[consultants] hydrateConsultantAdvisorHarness GET', runNum, e)
      }
    } else {
      const d = detailFromConsultantAssistant(assist, advisorId)
      applyConsultantAdvisorSnapshot(assist, advisorId, d)
    }
  }

  scrollChatToBottom()
  logInterpretThreadProbe('[A] hydrateConsultantAdvisorHarness: after assistant loop done')
}

async function onSend(text: string) {
  const trimmed = text.trim()
  await sendConsultantHarnessAiRunRound({
    userBubbleShort: trimmed,
    apiMessage: trimmed,
    assistantPlaceholder: '正在分析…',
  })
}

function formatCreateTime(raw: string): string {
  const s = raw?.trim()
  if (!s) return '—'
  const d = new Date(s)
  if (!Number.isNaN(d.getTime())) {
    return d.toLocaleString('zh-CN', { hour12: false })
  }
  return s
}

async function refreshRecentRuns(advisorId: number) {
  recentRunsLoading.value = true
  try {
    recentRuns.value = await fetchAdvisorWorkflowRuns(advisorId, {
      userId: session.userId,
      limit: 10,
    })
  } catch (e) {
    console.error('[consultants] refreshRecentRuns', e)
    recentRuns.value = []
  } finally {
    recentRunsLoading.value = false
  }
}

async function loadAdvisorContext(advisorId: number) {
  detailLoading.value = true
  workflowsLoading.value = true
  recentRunsLoading.value = true
  advisorDetail.value = null
  workflows.value = []
  recentRuns.value = []
  consultantWorkflowRefreshingWorkflowRunId.value = null
  try {
    const [dr, wr, rr, convR] = await Promise.allSettled([
      fetchAdvisorDetail(advisorId),
      fetchAdvisorWorkflows(advisorId),
      fetchAdvisorWorkflowRuns(advisorId, { userId: session.userId, limit: 10 }),
      session.hasRealAiContext
        ? fetchAdvisorConversation(advisorId, advisorConversationFetchParams())
        : Promise.resolve(null as AdvisorConversationDTO | null),
    ])

    let convDto: AdvisorConversationDTO | null = null
    if (convR.status === 'fulfilled' && convR.value != null) {
      convDto = convR.value
    } else if (convR.status === 'rejected') {
      console.error('[consultants] fetchAdvisorConversation', convR.reason)
      ElMessage.error(
        convR.reason instanceof Error ? convR.reason.message : '加载顾问会话失败',
      )
    }

    let detail: AdvisorDetail | null = dr.status === 'fulfilled' ? dr.value : null
    if (dr.status === 'rejected') {
      console.error('[consultants] fetchAdvisorDetail', dr.reason)
      ElMessage.error(
        dr.reason instanceof Error ? dr.reason.message : '加载顾问详情失败',
      )
    }

    let wf: AdvisorWorkflowBinding[] = []
    if (wr.status === 'fulfilled') {
      wf = wr.value
    } else {
      console.error('[consultants] fetchAdvisorWorkflows', wr.reason)
      ElMessage.error(
        wr.reason instanceof Error ? wr.reason.message : '加载工作流失败',
      )
    }

    if (rr.status === 'fulfilled') {
      recentRuns.value = rr.value
    } else {
      console.error('[consultants] fetchAdvisorWorkflowRuns', rr.reason)
      recentRuns.value = []
    }

    if (!detail) {
      const s = advisorsList.value.find((a) => a.id === advisorId)
      if (s) {
        detail = {
          ...s,
          capabilities: [],
          exampleQuestions: [],
        }
      }
    }
    advisorDetail.value = detail
    workflows.value = wf

    const threadTitle =
      detail?.name?.trim() ??
      advisorsList.value.find((a) => a.id === advisorId)?.name?.trim() ??
      `顾问 ${advisorId}`

    if (convDto != null) {
      mergeAdvisorConversationIntoStore(advisorId, convDto, threadTitle)
    } else {
      const lid = `consultant_${advisorId}`
      const row = chat.conversationList.find((c) => c.localId === lid)
      if (row) row.title = threadTitle
    }
  } catch (e) {
    console.error('[consultants] loadAdvisorContext', e)
    ElMessage.error(e instanceof Error ? e.message : '加载顾问信息失败')
  } finally {
    detailLoading.value = false
    workflowsLoading.value = false
    recentRunsLoading.value = false
  }
  await hydrateConsultantAdvisorHarness(advisorId)
  logInterpretThreadProbe('[A] loadAdvisorContext: after hydrateConsultantAdvisorHarness')
  await hydrateConsultantWorkflowExecution(advisorId)
}

function selectAdvisor(id: number) {
  if (currentAdvisorIdNum.value === id) {
    void router.replace({ path: '/consultants', query: { advisor: String(id) } })
    return
  }
  currentAdvisorIdNum.value = id
  void chat.activateConsultantAdvisor(String(id), advisorTitleHint(id))
  void router.replace({ path: '/consultants', query: { advisor: String(id) } })
  void loadAdvisorContext(id)
  scrollChatToBottom()
}

async function onRecentRunClick(r: AdvisorWorkflowRunItem) {
  const aid = currentAdvisorIdNum.value
  if (aid == null || recentRunHydratingWorkflowRunId.value != null) return

  recentRunHydratingWorkflowRunId.value = r.workflowRunId
  try {
    const detail = await fetchWorkflowRun(r.workflowRunId)
    if (!assertWorkflowRunBelongsCurrentAdvisor(aid, detail, r)) return

    let answerPreviewFromAi: string | undefined
    if (bridgedWorkflowRunIdToAiRun(detail.runId)) {
      try {
        const ar = await fetchAiRun(detail.runId!)
        if (
          typeof ar.advisorId === 'number' &&
          Number.isFinite(ar.advisorId) &&
          ar.advisorId !== aid
        ) {
          ElMessage.warning(
            '该工作流关联的 AiRun 不属于当前顾问，无法在此还原执行现场。',
          )
          return
        }
        answerPreviewFromAi = ar.answerPreview
      } catch (e) {
        console.warn('[consultants] recent run restore: fetchAiRun optional', e)
        /* 无上桥 runId 或 GET 失败时仅展示 workflow_run，不报错 */
      }
    }

    consultantWfRuntime.restoreFromRecentRunFetch(aid, r, detail, answerPreviewFromAi)
    upsertConsultantWorkflowResultCardFromPinia(aid)
    scrollChatToBottom()
  } catch (e) {
    console.error('[consultants] fetchWorkflowRun', e)
    ElMessage.error(e instanceof Error ? e.message : '加载工作流运行详情失败')
  } finally {
    recentRunHydratingWorkflowRunId.value = null
  }
}

async function onWorkflowRun(w: AdvisorWorkflowBinding) {
  const aid = currentAdvisorIdNum.value
  if (aid == null) return
  logWorkflowRuntimeProbe('[B] follow-up / run workflow: user clicked button', aid, {
    workflowId: w.workflowId,
    workflowName: w.name,
  })
  workflowSubmitting.value = true
  try {
    const res = await runWorkflow(w.workflowId, {
      userId: session.userId,
      departmentId: session.departmentId,
      distributerId: session.distributerId,
      scopeMode: session.scopeMode,
      advisorId: aid,
      inputParams: {},
    })
    consultantWfRuntime.initializeFromPost(aid, w, res)
    logWorkflowRuntimeProbe('[B] follow-up: POST workflow run OK (initializeFromPost)', aid, {
      resWorkflowRunId: res.workflowRunId,
      resRunId: res.runId,
      resStatus: res.status,
    })
    upsertConsultantWorkflowResultCardFromPinia(aid)
    scrollChatToBottom()
    await refreshConsultantWorkflowExecution(aid)
    logWorkflowRuntimeProbe('[B] follow-up: after refreshConsultantWorkflowExecution', aid)

    await refreshRecentRuns(aid)
  } catch (e) {
    console.error('[consultants] runWorkflow', e)
    ElMessage.error(e instanceof Error ? e.message : '发起工作流失败')
  } finally {
    workflowSubmitting.value = false
  }
}

function resolveInitialAdvisorId(): number | null {
  if (!advisorsList.value.length) return null
  const raw = route.query.advisor
  const q = typeof raw === 'string' && raw !== '' ? Number(raw) : NaN
  if (Number.isFinite(q) && advisorsList.value.some((a) => a.id === q)) return q
  return advisorsList.value[0].id
}

watch(
  () => route.query.advisor,
  async (raw) => {
    if (!advisorsList.value.length) return
    const q = typeof raw === 'string' && raw !== '' ? Number(raw) : NaN
    if (!Number.isFinite(q) || !advisorsList.value.some((a) => a.id === q)) return
    if (q === currentAdvisorIdNum.value) return
    currentAdvisorIdNum.value = q
    await chat.activateConsultantAdvisor(String(q), advisorTitleHint(q))
    await loadAdvisorContext(q)
    scrollChatToBottom()
  },
)

watch(
  consultantDisplayedMessages,
  () => scrollChatToBottom(),
  { deep: true },
)

watch(
  () => chat.steps.length,
  () => scrollChatToBottom(),
)

watch(
  () => chat.selectedConversationLocalId,
  () => {
    chat.closeSseLocal('consultant_conversation_switch')
    scrollChatToBottom()
  },
)

watch(currentAdvisorIdNum, () => {
  stopConsultantAiRunPoll()
})

onUnmounted(() => {
  stopConsultantAiRunPoll()
  unregisterConsultantDebugExport()
  detachConsultantDebugExportFromWindow()
})

onBeforeRouteLeave(() => {
  logInterpretThreadProbe('[A] route: leaving ConsultantsView')
})

/** keep-alive / 视图缓存时可能比 onMounted 更常触发；仅打日志不改变状态 */
onActivated(() => {
  logInterpretThreadProbe('[A] ConsultantsView onActivated')
})

onMounted(async () => {
  registerConsultantDebugExport({
    getAdvisorId: () => currentAdvisorIdNum.value,
    getAdvisorName: () => displayName.value,
  })
  attachConsultantDebugExportToWindow()

  listLoading.value = true
  listError.value = null
  try {
    advisorsList.value = await fetchAdvisorList()
  } catch (e) {
    console.error('[consultants] fetchAdvisorList', e)
    listError.value = e instanceof Error ? e.message : '顾问列表加载失败'
    ElMessage.error(listError.value)
  } finally {
    listLoading.value = false
  }

  void chat.fetchConversationList()

  if (!advisorsList.value.length) {
    return
  }

  for (const a of advisorsList.value) {
    chat.ensureConsultantThread(String(a.id), a.name)
  }

  const initial = resolveInitialAdvisorId()
  if (initial == null) return

  currentAdvisorIdNum.value = initial
  await chat.activateConsultantAdvisor(String(initial), advisorTitleHint(initial))
  await router.replace({ path: '/consultants', query: { advisor: String(initial) } })
  await loadAdvisorContext(initial)
  scrollChatToBottom()
})
</script>

<style scoped>
.consultants-root {
  display: grid;
  grid-template-columns: 200px minmax(0, 1fr) 300px;
  grid-template-rows: minmax(0, 1fr);
  flex: 1;
  height: 100%;
  min-height: 0;
  min-width: 0;
  overflow: hidden;
  background: linear-gradient(165deg, #f8fafc 0%, #eef2ff 35%, #f9fafb 100%);
  border-top: 1px solid rgba(226, 232, 240, 0.9);
}

.subnav {
  border-right: 1px solid rgba(226, 232, 240, 0.95);
  background: rgba(255, 255, 255, 0.65);
  backdrop-filter: blur(10px);
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
}

.subnav-title {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #94a3b8;
  padding: 14px 14px 8px;
}

.subnav-muted,
.subnav-error {
  padding: 8px 14px;
  font-size: 13px;
}

.subnav-error {
  color: #b91c1c;
  line-height: 1.45;
}

.subnav-list {
  list-style: none;
  margin: 0;
  padding: 0 8px 12px;
}

.subnav-item {
  width: 100%;
  text-align: left;
  border: none;
  background: transparent;
  border-radius: 8px;
  padding: 9px 10px;
  font-size: 13px;
  color: #334155;
  cursor: pointer;
  font-family: inherit;
  line-height: 1.35;
  transition:
    background 0.12s ease,
    color 0.12s ease;
}

.subnav-item:hover {
  background: rgba(99, 102, 241, 0.08);
  color: #1e293b;
}

.subnav-item.active {
  background: linear-gradient(120deg, rgba(99, 102, 241, 0.18), rgba(129, 140, 248, 0.12));
  color: #312e81;
  font-weight: 600;
}

.chat-col {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.82);
  backdrop-filter: blur(12px);
  border-right: 1px solid rgba(226, 232, 240, 0.85);
}

.chat-head {
  flex-shrink: 0;
  padding: 16px 20px 12px;
  border-bottom: 1px solid rgba(241, 245, 249, 0.95);
}

/** 顾问标题（红框区）固定，其下工作流卡片 + 对话统一滚动 */
.consultant-body-scroll {
  flex: 1;
  min-height: 0;
  min-width: 0;
  overflow-x: hidden;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  padding-top: 8px;
}

.chat-head-top {
  display: flex;
  align-items: center;
  gap: 10px;
}

.advisor-name {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: #0f172a;
}

.chat-head-loading {
  color: #6366f1;
}

.advisor-subtitle {
  margin: 8px 0 0;
  font-size: 14px;
  font-weight: 600;
  color: #475569;
  line-height: 1.45;
}

.advisor-tagline {
  margin: 8px 0 0;
  font-size: 13px;
  line-height: 1.55;
  color: #64748b;
}

.muted-loading {
  color: #94a3b8;
}

.example-row {
  margin-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.example-label {
  font-size: 12px;
  font-weight: 600;
  color: #94a3b8;
}

.example-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.example-chip {
  cursor: pointer;
  border: 1px solid rgba(99, 102, 241, 0.28);
  background: rgba(255, 255, 255, 0.9);
  color: #4338ca;
  font-size: 12px;
  padding: 6px 11px;
  border-radius: 999px;
  font-family: inherit;
  line-height: 1.35;
  transition:
    border-color 0.15s ease,
    background 0.15s ease;
}

.example-chip:hover {
  border-color: #6366f1;
  background: #eef2ff;
}

.chat-scroll {
  padding: 8px 16px 16px;
}

.chat-foot {
  flex-shrink: 0;
  padding: 0 16px 14px;
  background: rgba(255, 255, 255, 0.96);
}

.tools-col {
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(10px);
  display: flex;
  flex-direction: column;
}

.tools-scroll {
  flex: 1;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 14px 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.tool-block {
  flex-shrink: 0;
}

.tool-h {
  margin: 0 0 10px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #64748b;
}

.tool-strong {
  margin: 0 0 6px;
  font-size: 15px;
  font-weight: 700;
  color: #0f172a;
}

.tool-body {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  color: #475569;
}

.tool-ul {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
  line-height: 1.65;
  color: #334155;
}

.workflow-btns {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.workflow-btn {
  text-align: left;
  cursor: pointer;
  border: 1px solid rgba(226, 232, 240, 0.95);
  background: rgba(248, 250, 252, 0.9);
  border-radius: 10px;
  padding: 9px 11px;
  font-size: 13px;
  font-weight: 600;
  color: #334155;
  font-family: inherit;
  transition:
    border-color 0.15s ease,
    background 0.15s ease;
}

.workflow-btn:hover:not(:disabled) {
  border-color: rgba(99, 102, 241, 0.35);
  background: #fff;
}

.workflow-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.tool-muted {
  margin: 0;
  font-size: 13px;
  color: #94a3b8;
  line-height: 1.5;
}

.tool-muted-tight {
  margin: 0 0 8px;
  font-size: 12px;
}

.tool-muted.tight {
  margin-top: 4px;
}

.recent-runs-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.recent-run-row {
  width: 100%;
  text-align: left;
  cursor: pointer;
  border: 1px solid rgba(226, 232, 240, 0.95);
  background: rgba(248, 250, 252, 0.85);
  border-radius: 10px;
  padding: 8px 10px;
  font-family: inherit;
  display: flex;
  flex-direction: column;
  gap: 4px;
  transition:
    border-color 0.15s ease,
    background 0.15s ease;
}

.recent-run-row:hover:not(:disabled) {
  border-color: rgba(99, 102, 241, 0.3);
  background: #fff;
}

.recent-run-row:disabled {
  cursor: wait;
  opacity: 0.65;
}

.recent-run-name {
  font-size: 13px;
  font-weight: 600;
  color: #1e293b;
  line-height: 1.35;
  word-break: break-word;
}

.recent-run-meta {
  font-size: 11px;
  color: #64748b;
  line-height: 1.35;
}

@media (max-width: 1100px) {
  .consultants-root {
    grid-template-columns: 180px minmax(0, 1fr) 260px;
  }
}
</style>
