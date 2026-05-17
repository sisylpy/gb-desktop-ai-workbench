<template>
  <div class="wf-page">
    <header class="hero">
      <h1 class="hero-title">工作流中心</h1>
      <p class="hero-desc">
        发起运行后顶部展示「执行现场」面板：可刷新
        <code class="hero-code">GET /api/ai/workflow-runs/{workflowRunId}</code>
        与
        <code class="hero-code">GET /api/ai/runs/{runId}</code>
        ，非 SSE、非聊天主链路。
      </p>
    </header>

    <section
      v-if="runDetail"
      class="run-detail-panel"
      aria-label="工作流运行详情"
    >
      <div class="run-detail-top">
        <div class="run-detail-brand">
          <span class="run-detail-badge">执行现场</span>
          <h2 class="run-detail-heading">{{ runDetail.workflowName }}</h2>
        </div>
        <div class="run-detail-actions">
          <button
            v-if="canRefreshPanel"
            type="button"
            class="btn-secondary"
            :disabled="panelRefreshing"
            @click="refreshPanel"
          >
            {{ panelRefreshing ? '刷新中…' : '刷新结果' }}
          </button>
          <button type="button" class="btn-ghost" @click="closeRunDetail">
            关闭
          </button>
        </div>
      </div>

      <p v-if="workflowRunFetchFailed" class="workflow-sync-warn">
        workflow_run 未能刷新，请点击「刷新结果」重试。
      </p>

      <dl class="run-detail-meta">
        <div class="meta-row">
          <dt>workflowRunId</dt>
          <dd>{{ formatOptionalId(displayWorkflowRunId) }}</dd>
        </div>
        <div class="meta-row">
          <dt>runId</dt>
          <dd>{{ formatOptionalId(displayRunId) }}</dd>
        </div>
        <div class="meta-row meta-row-status">
          <dt>status</dt>
          <dd>
            <span class="meta-status">{{ displayStatus || '—' }}</span>
            <p v-if="statusUpper === 'COMPLETED'" class="status-hint status-hint-done">
              工作流已完成
            </p>
            <p v-else-if="statusUpper === 'RUNNING'" class="status-hint status-hint-run">
              工作流运行中
            </p>
            <p v-else-if="statusUpper === 'FAILED'" class="status-hint status-hint-fail">
              {{ failMessage }}
            </p>
          </dd>
        </div>
        <div class="meta-row meta-row-wide">
          <dt>resultSummary</dt>
          <dd class="meta-multiline">{{ displayResultSummary }}</dd>
        </div>
        <div class="meta-row">
          <dt>finishedAt</dt>
          <dd>{{ displayFinishedAt }}</dd>
        </div>
        <div v-if="hasConversationId(runDetail)" class="meta-row">
          <dt>conversationId</dt>
          <dd>{{ formatOptionalId(runDetail.conversationId) }}</dd>
        </div>
      </dl>

      <div class="run-detail-preview-block">
        <h3 class="preview-title">answerPreview（GET /api/ai/runs）</h3>
        <p v-if="panelRefreshing && runDetail.runId != null" class="preview-hint">加载预览中…</p>
        <p v-else-if="runPreviewFetchFailed" class="preview-warn">
          未能加载预览，请点击「刷新结果」重试。
        </p>
        <pre v-else-if="runAnswerPreview" class="preview-body">{{ runAnswerPreview }}</pre>
        <p v-else-if="runDetail.runId != null" class="preview-hint">
          正在生成结果，可稍后刷新
        </p>
        <p v-else class="preview-muted">未返回 runId，无法通过该接口拉取预览。</p>
      </div>
    </section>

    <div class="toolbar">
      <span class="toolbar-label">分类</span>
      <div class="filter-chips">
        <button
          v-for="opt in categoryOptions"
          :key="opt.value || 'all'"
          type="button"
          class="chip"
          :class="{ active: categoryFilter === opt.value }"
          @click="categoryFilter = opt.value"
        >
          {{ opt.label }}
        </button>
      </div>
    </div>

    <p v-if="listLoading" class="state-muted">加载工作流列表…</p>
    <p v-else-if="listError" class="state-error">{{ listError }}</p>
    <p v-else-if="!filteredWorkflows.length" class="state-muted">
      {{ categoryFilter ? '该分类下暂无工作流。' : '暂无可用工作流。' }}
    </p>

    <div v-else class="tiles">
      <article v-for="w in filteredWorkflows" :key="w.workflowId" class="tile">
        <div class="tile-head">
          <h2 class="tile-title">{{ w.name }}</h2>
          <span v-if="needsHarnessTag(w)" class="tile-tag">待接 Harness</span>
        </div>
        <p v-if="w.category" class="tile-cat">{{ w.category }}</p>
        <p class="tile-desc">{{ w.description || '—' }}</p>
        <div class="tile-foot">
          <button
            type="button"
            class="run-btn"
            :disabled="runningId === w.workflowId"
            @click="onRun(w)"
          >
            {{ runningId === w.workflowId ? '提交中…' : '运行' }}
          </button>
        </div>
      </article>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  fetchAiRun,
  fetchWorkflowCatalog,
  fetchWorkflowRun,
  runWorkflow,
} from '@/api/advisorsApi'
import {
  useWorkflowRuntimeStore,
  workflowHubNeedsAutoRefresh,
} from '@/stores/workflowRuntimeStore'
import { useSessionStore } from '@/stores/sessionStore'
import type { WorkflowRunRecordDetail } from '@/types/advisor'
import type { WorkflowCatalogItem } from '@/types/workflow'

/** 面板展示的最近一次 POST /workflows/{id}/run 返回（状态以前端收到的为准，不做推断合并） */
type WorkflowRunDetailPayload = {
  workflowName: string
  status: string
  workflowRunId?: number
  runId?: string | number
  conversationId?: string | number
}

const session = useSessionStore()
const wfRuntime = useWorkflowRuntimeStore()

const workflows = ref<WorkflowCatalogItem[]>([])
const listLoading = ref(false)
const listError = ref<string | null>(null)
const categoryFilter = ref<string>('')
const runningId = ref<number | null>(null)

const runDetail = ref<WorkflowRunDetailPayload | null>(null)
const runAnswerPreview = ref('')
const runPreviewFetchFailed = ref(false)
/** GET /api/ai/workflow-runs/{id} 刷新结果 */
const workflowRunFromGet = ref<WorkflowRunRecordDetail | null>(null)
const workflowRunFetchFailed = ref(false)
const panelRefreshing = ref(false)

const categoryOptions = [
  { label: '全部', value: '' },
  { label: '经营', value: '经营' },
  { label: '采购', value: '采购' },
  { label: '库存', value: '库存' },
  { label: '菜品', value: '菜品' },
] as const

const filteredWorkflows = computed(() => {
  const cat = categoryFilter.value.trim()
  if (!cat) return workflows.value
  return workflows.value.filter((w) => (w.category ?? '').trim() === cat)
})

const canRefreshPanel = computed(() => {
  const d = runDetail.value
  if (!d) return false
  return d.workflowRunId != null || d.runId != null
})

const displayWorkflowRunId = computed(
  () => workflowRunFromGet.value?.workflowRunId ?? runDetail.value?.workflowRunId,
)

const displayRunId = computed(() => workflowRunFromGet.value?.runId ?? runDetail.value?.runId)

const displayStatus = computed(
  () => workflowRunFromGet.value?.status ?? runDetail.value?.status ?? '',
)

const displayResultSummary = computed(() => {
  const s = workflowRunFromGet.value?.resultSummary?.trim()
  return s ? s : '—'
})

const displayFinishedAt = computed(() => {
  const t = workflowRunFromGet.value?.finishedAt?.trim()
  return t ? t : '—'
})

const statusUpper = computed(() => displayStatus.value.trim().toUpperCase())

const failMessage = computed(() => {
  const msg = workflowRunFromGet.value?.errorMessage?.trim()
  return msg && msg.length ? msg : '—'
})

function needsHarnessTag(w: WorkflowCatalogItem): boolean {
  const i = (w.intentCode ?? '').trim()
  const p = (w.pathCode ?? '').trim()
  const k = (w.harnessPathKey ?? '').trim()
  return !i && !p && !k
}

function formatOptionalId(v: string | number | undefined): string {
  if (v === undefined || v === null) return '—'
  return String(v)
}

function hasConversationId(d: WorkflowRunDetailPayload): boolean {
  return d.conversationId !== undefined && d.conversationId !== null && String(d.conversationId) !== ''
}

function closeRunDetail() {
  runDetail.value = null
  runAnswerPreview.value = ''
  runPreviewFetchFailed.value = false
  workflowRunFromGet.value = null
  workflowRunFetchFailed.value = false
  panelRefreshing.value = false
  wfRuntime.clearSnapshot()
}

function hydrateExecutionFromStore(): boolean {
  const s = wfRuntime.snapshot
  if (!s || (s.workflowRunId == null && s.runId == null)) return false
  runDetail.value = {
    workflowName: s.workflowName,
    status: s.status,
    workflowRunId: s.workflowRunId,
    runId: s.runId,
    conversationId: s.conversationId,
  }
  runAnswerPreview.value = s.answerPreview ?? ''
  runPreviewFetchFailed.value = false
  workflowRunFetchFailed.value = false
  if (s.workflowGetSyncedAt != null) {
    workflowRunFromGet.value = {
      workflowRunId: s.workflowRunId,
      runId: s.runId,
      status: s.status,
      resultSummary: s.resultSummary,
      finishedAt: s.finishedAt,
      errorMessage: s.errorMessage,
    }
  } else {
    workflowRunFromGet.value = null
  }
  return true
}

async function refreshPanel() {
  const d = runDetail.value
  if (!d) return
  const wfId = d.workflowRunId
  const rid = d.runId
  if (wfId == null && rid == null) return

  panelRefreshing.value = true
  if (wfId != null) workflowRunFetchFailed.value = false
  if (rid != null) runPreviewFetchFailed.value = false

  const tasks: Promise<void>[] = []

  if (wfId != null) {
    tasks.push(
      (async () => {
        try {
          workflowRunFromGet.value = await fetchWorkflowRun(wfId)
        } catch (e) {
          console.error('[workflow-hub] fetchWorkflowRun', e)
          workflowRunFetchFailed.value = true
        }
      })(),
    )
  }

  if (rid != null) {
    tasks.push(
      (async () => {
        try {
          const preview = await fetchAiRun(rid)
          runAnswerPreview.value = (preview.answerPreview ?? '').trim()
        } catch (e) {
          console.error('[workflow-hub] fetchAiRun', e)
          runPreviewFetchFailed.value = true
          runAnswerPreview.value = ''
        }
      })(),
    )
  }

  await Promise.all(tasks)

  if (wfRuntime.snapshot) {
    if (wfId != null && !workflowRunFetchFailed.value && workflowRunFromGet.value != null) {
      wfRuntime.patchAfterSuccessfulWorkflowFetch(workflowRunFromGet.value)
    }
    wfRuntime.patchAfterAiRunAnswerPreview(runAnswerPreview.value)
  }

  panelRefreshing.value = false
}

async function loadList() {
  listLoading.value = true
  listError.value = null
  try {
    workflows.value = await fetchWorkflowCatalog()
  } catch (e) {
    console.error('[workflow-hub] fetchWorkflowCatalog', e)
    listError.value = e instanceof Error ? e.message : '加载工作流失败'
    workflows.value = []
  } finally {
    listLoading.value = false
  }
}

async function onRun(w: WorkflowCatalogItem) {
  runningId.value = w.workflowId
  try {
    const res = await runWorkflow(w.workflowId, {
      userId: session.userId,
      distributerId: session.distributerId,
      scopeMode: session.scopeMode,
      inputParams: {},
    })
    runDetail.value = {
      workflowName: w.name,
      status: res.status,
      workflowRunId: res.workflowRunId,
      runId: res.runId,
      conversationId: res.conversationId,
    }
    wfRuntime.initializeFromPost(w, res)

    runAnswerPreview.value = ''
    runPreviewFetchFailed.value = false
    workflowRunFromGet.value = null
    workflowRunFetchFailed.value = false
    await refreshPanel()
  } catch (e) {
    console.error('[workflow-hub] runWorkflow', e)
    ElMessage.error(e instanceof Error ? e.message : '运行失败')
  } finally {
    runningId.value = null
  }
}

onMounted(async () => {
  void loadList()
  if (hydrateExecutionFromStore()) {
    const s = wfRuntime.snapshot
    if (s && workflowHubNeedsAutoRefresh(s)) await refreshPanel()
  }
})
</script>

<style scoped>
.wf-page {
  max-width: 1100px;
  margin: 0 auto;
  padding-bottom: 32px;
}

.hero {
  margin-bottom: 20px;
}

.hero-title {
  margin: 0 0 8px;
  font-size: 26px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: #0f172a;
}

.hero-desc {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: #64748b;
  max-width: 68ch;
}

.hero-code {
  font-size: 12px;
  font-family: ui-monospace, monospace;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(241, 245, 249, 0.95);
  color: #334155;
}

.workflow-sync-warn {
  margin: 0;
  padding: 10px 20px;
  font-size: 13px;
  color: #b45309;
  background: rgba(251, 191, 36, 0.12);
  border-bottom: 1px solid rgba(251, 191, 36, 0.35);
}

.run-detail-panel {
  margin-bottom: 22px;
  padding: 0;
  border-radius: 16px;
  border: 1px solid rgba(59, 130, 246, 0.35);
  background:
    linear-gradient(165deg, rgba(239, 246, 255, 0.98) 0%, rgba(255, 255, 255, 0.96) 42%, #fff 100%);
  box-shadow:
    0 4px 6px rgba(15, 23, 42, 0.04),
    0 18px 44px rgba(37, 99, 235, 0.12);
  overflow: hidden;
}

.run-detail-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 20px 14px;
  border-bottom: 1px solid rgba(226, 232, 240, 0.95);
  background: linear-gradient(90deg, rgba(59, 130, 246, 0.07), transparent);
}

.run-detail-brand {
  min-width: 0;
}

.run-detail-badge {
  display: inline-block;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #1d4ed8;
  background: rgba(59, 130, 246, 0.15);
  padding: 4px 10px;
  border-radius: 6px;
  margin-bottom: 8px;
}

.run-detail-heading {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.35;
  word-break: break-word;
}

.run-detail-actions {
  flex-shrink: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}

.btn-secondary {
  border: 1px solid rgba(37, 99, 235, 0.45);
  background: #fff;
  color: #1d4ed8;
  font-size: 13px;
  font-weight: 600;
  padding: 8px 16px;
  border-radius: 10px;
  cursor: pointer;
  font-family: inherit;
  transition:
    background 0.15s ease,
    border-color 0.15s ease;
}

.btn-secondary:hover:not(:disabled) {
  background: rgba(239, 246, 255, 0.95);
}

.btn-secondary:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.btn-ghost {
  border: none;
  background: transparent;
  color: #64748b;
  font-size: 13px;
  font-weight: 600;
  padding: 8px 10px;
  cursor: pointer;
  font-family: inherit;
}

.btn-ghost:hover {
  color: #0f172a;
}

.run-detail-meta {
  margin: 0;
  padding: 14px 20px;
  display: grid;
  gap: 10px 20px;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
}

.meta-row {
  margin: 0;
}

.meta-row dt {
  margin: 0 0 4px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: #94a3b8;
}

.meta-row dd {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: #334155;
  font-variant-numeric: tabular-nums;
  word-break: break-all;
}

.meta-row-wide {
  grid-column: 1 / -1;
}

.meta-multiline {
  white-space: pre-wrap;
  font-weight: 500;
  line-height: 1.5;
}

.meta-row-status .status-hint {
  margin: 8px 0 0;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.45;
}

.status-hint-done {
  color: #047857;
}

.status-hint-run {
  color: #1d4ed8;
}

.status-hint-fail {
  color: #b91c1c;
  font-weight: 500;
}

.meta-status {
  font-family: ui-monospace, monospace;
  color: #0f172a;
}

.run-detail-preview-block {
  padding: 16px 20px 18px;
  border-top: 1px solid rgba(226, 232, 240, 0.95);
  background: rgba(248, 250, 252, 0.65);
}

.preview-title {
  margin: 0 0 10px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: #64748b;
}

.preview-body {
  margin: 0;
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid rgba(226, 232, 240, 0.98);
  background: #fff;
  font-size: 13px;
  line-height: 1.6;
  color: #1e293b;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: ui-monospace, monospace;
  max-height: min(42vh, 420px);
  overflow: auto;
}

.preview-hint {
  margin: 0;
  font-size: 13px;
  color: #64748b;
  line-height: 1.55;
}

.preview-muted {
  margin: 0;
  font-size: 13px;
  color: #94a3b8;
}

.preview-warn {
  margin: 0;
  font-size: 13px;
  color: #b45309;
  line-height: 1.55;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 18px;
}

.toolbar-label {
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.filter-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.chip {
  border: 1px solid rgba(226, 232, 240, 0.95);
  background: rgba(255, 255, 255, 0.85);
  color: #475569;
  font-size: 13px;
  font-weight: 500;
  padding: 6px 14px;
  border-radius: 999px;
  cursor: pointer;
  font-family: inherit;
  transition:
    background 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
}

.chip:hover {
  border-color: rgba(148, 163, 184, 0.8);
  color: #0f172a;
}

.chip.active {
  border-color: rgba(59, 130, 246, 0.45);
  background: rgba(239, 246, 255, 0.95);
  color: #1d4ed8;
}

.state-muted,
.state-error {
  margin: 0 0 20px;
  font-size: 14px;
}

.state-muted {
  color: #64748b;
}

.state-error {
  color: #b91c1c;
}

.tiles {
  display: grid;
  gap: 14px;
}

@media (min-width: 640px) {
  .tiles {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 960px) {
  .tiles {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.tile {
  position: relative;
  text-align: left;
  padding: 18px 18px 16px;
  border-radius: 14px;
  border: 1px solid rgba(226, 232, 240, 0.95);
  background:
    linear-gradient(145deg, rgba(255, 255, 255, 0.92) 0%, rgba(248, 250, 252, 0.88) 100%);
  box-shadow: 0 14px 30px rgba(15, 23, 42, 0.06);
}

.tile-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 6px;
}

.tile-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #111827;
  line-height: 1.35;
  flex: 1;
  min-width: 0;
}

.tile-tag {
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 700;
  color: #b45309;
  background: rgba(251, 191, 36, 0.18);
  padding: 3px 8px;
  border-radius: 6px;
}

.tile-cat {
  margin: 0 0 8px;
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
}

.tile-desc {
  margin: 0 0 14px;
  font-size: 13px;
  line-height: 1.55;
  color: #6b7280;
  min-height: 2.6em;
}

.tile-foot {
  display: flex;
  justify-content: flex-end;
}

.run-btn {
  border: none;
  border-radius: 8px;
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  background: linear-gradient(180deg, #3b82f6 0%, #2563eb 100%);
  color: #fff;
  box-shadow: 0 4px 12px rgba(37, 99, 235, 0.25);
  transition:
    opacity 0.15s ease,
    transform 0.12s ease;
}

.run-btn:hover:not(:disabled) {
  transform: translateY(-1px);
}

.run-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}
</style>
