<template>
  <div class="msg" :class="message.role">
    <div class="bubble">
      <div v-if="message.role === 'user'" class="content user">{{ message.content }}</div>
      <!-- D-Advisor-08：工作流业务结果卡片（非调试主视觉） -->
      <template v-else-if="message.consultantWorkflowResult">
        <div class="workflow-result-card">
          <div class="workflow-result-head">
            <span class="workflow-result-title">{{
              (message.consultantWorkflowResult.workflowName ?? '').trim() || '工作流'
            }}</span>
            <span :class="['workflow-status-chip', workflowStatusClass]">{{ workflowStatusLabel }}</span>
          </div>
          <p v-if="message.consultantWorkflowResult.errorMessage?.trim()" class="workflow-result-warn">
            {{ message.consultantWorkflowResult.errorMessage }}
          </p>
          <div class="workflow-result-body">
            <div class="workflow-result-field">
              <span class="workflow-result-k">结果摘要</span>
              <pre class="workflow-result-summary">{{
                (message.consultantWorkflowResult.resultSummary ?? '').trim() || '—'
              }}</pre>
            </div>
            <div
              v-if="(message.consultantWorkflowResult.answerPreview ?? '').trim().length"
              class="workflow-result-field"
            >
              <span class="workflow-result-k">预览</span>
              <pre class="workflow-result-preview">{{ message.consultantWorkflowResult.answerPreview }}</pre>
            </div>
            <p v-if="finishedAtDisplay" class="workflow-finished muted">
              {{ finishedAtDisplay }}
            </p>
          </div>
          <div class="workflow-result-actions">
            <el-button size="small" :loading="workflowRefreshBusyLocal" @click="emitWorkflowRefresh">
              刷新结果
            </el-button>
            <el-button
              size="small"
              type="primary"
              :disabled="!canInterpretWorkflow || consultantAssistantRequestBusy"
              @click="emitInterpret"
            >
              让顾问解读结果
            </el-button>
          </div>
          <details class="workflow-run-details">
            <summary>运行详情（调试）</summary>
            <ul class="workflow-debug-list">
              <li>workflowRunId：{{ formatId(message.consultantWorkflowResult.workflowRunId) }}</li>
              <li>runId：{{ formatId(message.consultantWorkflowResult.runId) }}</li>
              <li>advisorId：{{ formatId(message.consultantWorkflowResult.advisorId) }}</li>
              <li>status：{{ (message.consultantWorkflowResult.status ?? '—').trim() || '—' }}</li>
            </ul>
          </details>
        </div>
        <div class="msg-actions workflow-result-msg-actions">
          <el-tooltip :content="workflowPinTooltip" placement="top">
            <el-button text size="small" @click.stop="onWorkflowPinStub">
              <el-icon><LocationFilled /></el-icon>
            </el-button>
          </el-tooltip>
          <el-tooltip :content="workflowNoteTooltip" placement="top">
            <el-button text size="small" @click.stop="onWorkflowNoteStub">
              <el-icon><Document /></el-icon>
            </el-button>
          </el-tooltip>
        </div>
      </template>
      <template v-else>
        <el-alert
          v-if="message.permissionDenied"
          class="perm-alert"
          type="warning"
          :closable="false"
          show-icon
          title="你当前账号没有查看该数据的权限。"
        >
          <p class="perm-line">建议范围：{{ scopeLine }}</p>
          <p class="perm-line">需要权限：{{ permLine }}</p>
        </el-alert>
        <div
          v-if="assistantMarkdownHtml !== null"
          class="content assistant"
          :class="{ 'with-perm-tip': message.permissionDenied }"
          v-html="assistantMarkdownHtml"
        />
        <CostDiagnosisCard v-if="message.role === 'assistant' && message.costDiagnosis && !message.permissionDenied" :diagnosis="message.costDiagnosis" />
      </template>
      <div v-if="message.attachments?.length" class="atts">
        <AttachmentCard v-for="(a, i) in message.attachments" :key="i" :attachment="a" />
      </div>
      <!-- 助手消息操作栏：显示图钉和保存笔记按钮 -->
      <div
        v-if="
          message.role === 'assistant' &&
          message.content &&
          !message.permissionDenied &&
          !message.consultantWorkflowResult
        "
        class="msg-actions"
      >
        <el-tooltip :content="message.pinned ? '取消图钉' : '加图钉'" placement="top">
          <el-button
            text
            size="small"
            :disabled="isPinning"
            :class="{ 'is-pinned': message.pinned }"
            @click.stop="onPinClick"
          >
            <el-icon v-if="isPinning" class="is-loading"><Loading /></el-icon>
            <el-icon v-else><LocationFilled /></el-icon>
          </el-button>
        </el-tooltip>
        <el-tooltip :content="noteSaveTooltip" placement="top">
          <el-button
            text
            size="small"
            :disabled="isSavingNote"
            :class="{ 'is-noted': message.noted === true }"
            @click.stop="onSaveNoteClick"
          >
            <el-icon v-if="isSavingNote" class="is-loading"><Loading /></el-icon>
            <el-icon v-else><Document /></el-icon>
          </el-button>
        </el-tooltip>
      </div>
      <AiRunDebugPanel
        v-if="message.role === 'assistant' && !message.consultantWorkflowResult"
        :message="message"
      />
    </div>

    <div v-if="showConsultantWorkflowFollowup" class="consultant-followup-wrap">
      <div class="consultant-followup-title">建议继续运行</div>
      <div class="consultant-followup-btns">
        <button
          v-for="w in consultantFollowupWorkflows"
          :key="w.workflowId"
          type="button"
          class="consultant-followup-btn"
          :disabled="consultantFollowupBusy"
          @click="emit('consultant-followup-run', w)"
        >
          {{ w.name }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import MarkdownIt from 'markdown-it'
import { LocationFilled, Document, Loading } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import type { AiMessage } from '@/types/ai'
import type { AdvisorWorkflowBinding } from '@/types/advisor'
import AttachmentCard from '@/components/chat/AttachmentCard.vue'
import CostDiagnosisCard from '@/components/chat/CostDiagnosisCard.vue'
import AiRunDebugPanel from '@/components/chat/AiRunDebugPanel.vue'

const props = defineProps<{
  message: AiMessage
  isPinning?: boolean
  isSavingNote?: boolean
  consultantFollowupWorkflows?: AdvisorWorkflowBinding[]
  consultantFollowupBusy?: boolean
  consultantFollowupAdvisorId?: number | null
  consultantAssistantRequestBusy?: boolean
  consultantWorkflowCardRefreshingWorkflowRunId?: number | null
}>()

const emit = defineEmits<{
  pin: [message: AiMessage]
  'save-note': [message: AiMessage]
  'consultant-followup-run': [binding: AdvisorWorkflowBinding]
  'consultant-workflow-card-refresh': [message: AiMessage]
  'consultant-workflow-card-interpret': [message: AiMessage]
}>()

function onPinClick() {
  emit('pin', props.message)
}

function onSaveNoteClick() {
  emit('save-note', props.message)
}

function onWorkflowPinStub() {
  console.warn('[consultants] workflow_result pin: backend integration pending')
  ElMessage.info('工作流结果沉淀接口待接入')
}

function onWorkflowNoteStub() {
  console.warn('[consultants] workflow_result note: backend integration pending')
  ElMessage.info('工作流结果沉淀接口待接入')
}

function formatId(v: string | number | undefined): string {
  if (v === undefined || v === null) return '—'
  return String(v)
}

function emitWorkflowRefresh(): void {
  emit('consultant-workflow-card-refresh', props.message)
}

/** Pinia hydrate 中与当前卡片 workflowRunId 一致时显示卡片刷新 loading（无匹配 id 时无按钮 spin） */
const workflowRefreshBusyLocal = computed(() => {
  const wid = props.message.consultantWorkflowResult?.workflowRunId
  return (
    props.consultantWorkflowCardRefreshingWorkflowRunId != null &&
    wid === props.consultantWorkflowCardRefreshingWorkflowRunId
  )
})

const workflowStatusRaw = computed(
  () => (props.message.consultantWorkflowResult?.status ?? '').trim().toUpperCase(),
)

const workflowStatusLabel = computed(() => {
  const s = workflowStatusRaw.value
  if (!s) return '—'
  return s
})

const workflowStatusClass = computed(() => {
  const s = workflowStatusRaw.value
  if (['RUNNING', 'PENDING', 'QUEUED', 'IN_PROGRESS'].includes(s)) return 'wf-st-running'
  if (s === 'COMPLETED' || s === 'SUCCESS') return 'wf-st-done'
  if (['FAILED', 'ERROR', 'CANCELLED'].includes(s)) return 'wf-st-fail'
  return ''
})

const finishedAtDisplay = computed(() => {
  const raw = props.message.consultantWorkflowResult?.finishedAt?.trim()
  if (!raw) return ''
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return ''
  return `完成时间 · ${d.toLocaleString('zh-CN', { hour12: false })}`
})

const canInterpretWorkflow = computed(() => {
  const cr = props.message.consultantWorkflowResult
  if (!cr) return false
  const st = (cr.status ?? '').trim().toUpperCase()
  if (st !== 'COMPLETED' && st !== 'SUCCESS') return false
  return !!(cr.resultSummary ?? '').trim()
})

const workflowPinTooltip = '图钉（工作流结果待接入）'
const workflowNoteTooltip = '笔记（工作流结果待接入）'

function emitInterpret(): void {
  if (!canInterpretWorkflow.value) return
  emit('consultant-workflow-card-interpret', props.message)
}

const md = new MarkdownIt({ html: false, linkify: true, breaks: true })

const noteSaveTooltip = computed(() =>
  props.message.noted === true ? '已保存到笔记' : '保存为笔记',
)

const scopeLine = computed(() => props.message.permissionDenied?.suggestedScope?.trim() || '—')
const permLine = computed(() => props.message.permissionDenied?.requiredPermission?.trim() || '—')

const assistantMarkdownHtml = computed<string | null>(() => {
  if (props.message.role === 'user') return null
  /** 气泡正文优先 GET 快照内的 answerPreview（与 consultantAdvisorAiRun 对齐） */
  const bodyCandidate = (
    props.message.content ??
    props.message.consultantAdvisorAiRun?.answerPreview ??
    ''
  ).trim()
  if (!bodyCandidate) {
    if (props.message.permissionDenied) return null
    return '<span class="muted">正在生成…</span>'
  }
  return md.render(bodyCandidate)
})

/** 仅以顾问 AiRun GET 回填的 answerPreview 为准触发推荐（非 LLM 生成） */
const showConsultantWorkflowFollowup = computed(() => {
  if (props.message.role !== 'assistant') return false
  if (props.message.consultantWorkflowResult) return false
  if (props.message.permissionDenied) return false
  const rows = props.consultantFollowupWorkflows ?? []
  if (!rows.length) return false
  const expected = props.consultantFollowupAdvisorId
  if (expected == null) return false
  const p = props.message.consultantAdvisorAiRun
  const ap = (p?.answerPreview ?? '').trim()
  if (!ap.length) return false
  const bound = typeof p?.advisorId === 'number' ? p.advisorId : expected
  if (bound !== expected) return false
  return true
})
</script>

<style scoped>
.msg {
  display: flex;
  margin: 4px 0;
}
.msg.user {
  justify-content: flex-end;
}
.msg.assistant,
.msg.system {
  justify-content: flex-start;
}
.bubble {
  max-width: min(720px, 100%);
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 10px 12px;
}
.msg.user .bubble {
  background: #dbeafe;
  border-color: #bfdbfe;
}
.content {
  line-height: 1.6;
  word-break: break-word;
}
.content :deep(p) {
  margin: 0.5em 0;
}
.content :deep(ul) {
  padding-left: 18px;
  margin: 0.5em 0;
}
.atts {
  margin-top: 8px;
  display: grid;
  gap: 8px;
}
.perm-alert {
  width: 100%;
}
.with-perm-tip {
  margin-top: 10px;
}
.msg-actions {
  display: flex;
  gap: 4px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed #e5e7eb;
}
.msg-actions .el-button {
  color: #6b7280;
}
.msg-actions .el-button:hover {
  color: #3b82f6;
  background: #eff6ff;
}
.msg-actions .el-button:disabled {
  color: #9ca3af;
  cursor: not-allowed;
}
.msg-actions .el-button.is-pinned {
  color: #E6A23C;
}
.msg-actions .el-button.is-pinned:hover {
  color: #CC8F39;
  background: #fff8e6;
}
.msg-actions .el-button.is-noted {
  color: #67c23a;
}
.msg-actions .el-button.is-noted:hover {
  color: #529b2e;
  background: #f0f9eb;
}

.workflow-result-card {
  padding: 2px 0 4px;
}

.workflow-result-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}

.workflow-result-title {
  font-weight: 700;
  font-size: 14px;
  color: #111827;
}

.workflow-status-chip {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid #e5e7eb;
  color: #4b5563;
  background: #f9fafb;
}

.workflow-status-chip.wf-st-running {
  border-color: #93c5fd;
  background: #eff6ff;
  color: #1d4ed8;
}

.workflow-status-chip.wf-st-done {
  border-color: #86efac;
  background: #f0fdf4;
  color: #15803d;
}

.workflow-status-chip.wf-st-fail {
  border-color: #fca5a5;
  background: #fef2f2;
  color: #b91c1c;
}

.workflow-result-warn {
  margin: 0 0 8px;
  font-size: 12px;
  color: #b45309;
  line-height: 1.5;
}

.workflow-result-body {
  display: grid;
  gap: 10px;
}

.workflow-result-field {
  display: grid;
  gap: 4px;
}

.workflow-result-k {
  font-size: 11px;
  font-weight: 700;
  color: #6b7280;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.workflow-result-summary,
.workflow-result-preview {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: inherit;
}

.workflow-result-preview {
  color: #374151;
  background: #f9fafb;
  border-radius: 8px;
  padding: 8px 10px;
  border: 1px solid #f3f4f6;
}

.workflow-finished.muted {
  margin: 0;
  font-size: 12px;
  color: #6b7280;
}

.workflow-result-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.workflow-run-details {
  margin-top: 12px;
  font-size: 12px;
  color: #6b7280;
}

.workflow-run-details summary {
  cursor: pointer;
  user-select: none;
}

.workflow-debug-list {
  margin: 6px 0 0;
  padding-left: 18px;
  line-height: 1.5;
}

.workflow-result-msg-actions {
  margin-top: 8px;
}

.perm-line {
  margin: 6px 0 0;
  line-height: 1.55;
}

.consultant-followup-wrap {
  margin-top: 8px;
  margin-left: 2px;
  max-width: min(720px, 100%);
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px dashed rgba(59, 130, 246, 0.45);
  background: rgba(239, 246, 255, 0.5);
}

.consultant-followup-title {
  font-size: 12px;
  font-weight: 700;
  color: #1d4ed8;
  letter-spacing: 0.04em;
  margin-bottom: 8px;
}

.consultant-followup-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.consultant-followup-btn {
  border: 1px solid rgba(37, 99, 235, 0.4);
  border-radius: 999px;
  padding: 5px 12px;
  font-size: 12px;
  font-weight: 600;
  color: #1d4ed8;
  background: #fff;
  cursor: pointer;
  font-family: inherit;
}

.consultant-followup-btn:hover:not(:disabled) {
  background: rgba(239, 246, 255, 0.95);
}

.consultant-followup-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
