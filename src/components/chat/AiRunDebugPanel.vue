<template>
  <div v-if="visible" class="run-debug">
    <el-collapse v-model="openNames" class="run-debug-collapse">
      <el-collapse-item name="main">
        <template #title>
          <span class="run-debug-title">Run 调试信息</span>
          <span v-if="message.runDebugLoading" class="run-debug-loading">（加载 GET run）</span>
        </template>
        <div class="run-debug-inner">
          <p v-if="message.runDebugError" class="run-debug-err">
            {{ message.runDebugError }}
            <template v-if="message.runDebugHttpStatus != null">
              <span class="run-debug-meta">（HTTP {{ message.runDebugHttpStatus }}）</span>
            </template>
          </p>
          <p v-if="harnessNotesLine" class="run-debug-harness">{{ harnessNotesLine }}</p>
          <pre v-if="summaryText" class="run-debug-summary">{{ summaryText }}</pre>
          <p v-else-if="!message.runDebugLoading && !message.runDebugError" class="run-debug-muted">
            暂无调试字段摘要
          </p>
          <div v-if="canCopyReplay" class="run-debug-actions">
            <el-button size="small" type="primary" plain @click="onCopyReplay">复制 Replay</el-button>
          </div>
          <el-collapse
            v-if="rawJsonText || sseSummaryJsonText"
            v-model="rawOpen"
            class="run-debug-raw-collapse"
          >
            <el-collapse-item v-if="sseSummaryJsonText" title="SSE resolvedQueryContextSummary（合并）" name="sseSummary">
              <pre class="run-debug-raw">{{ sseSummaryJsonText }}</pre>
            </el-collapse-item>
            <el-collapse-item v-if="rawJsonText" title="原始 JSON 响应（GET run）" name="raw">
              <pre class="run-debug-raw">{{ rawJsonText }}</pre>
            </el-collapse-item>
          </el-collapse>
        </div>
      </el-collapse-item>
    </el-collapse>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { AiMessage } from '@/types/ai'
import { showAiRunDebugPanel } from '@/utils/aiRunDebug'
import { copyHarnessReplayToClipboard } from '@/utils/harnessReplay'

const props = defineProps<{ message: AiMessage }>()

const openNames = ref<string[]>(['main'])
const rawOpen = ref<string[]>([])

const visible = computed(
  () =>
    showAiRunDebugPanel() &&
    props.message.role === 'assistant' &&
    (props.message.runId != null ||
      props.message.runDebugLoading ||
      props.message.runDebug != null ||
      props.message.runDebugError != null ||
      !!(props.message.runDebugHarnessNotes && props.message.runDebugHarnessNotes.length > 0) ||
      props.message.runDebugRaw != null ||
      sseSummaryKeys.value.length > 0),
)

const canCopyReplay = computed(() => props.message.runId != null)

const harnessNotesLine = computed(() => {
  const n = props.message.runDebugHarnessNotes
  if (!n) return ''
  return n
})

const summaryText = computed(() => {
  const d = props.message.runDebug ?? props.message.runDebugFields
  if (!d) return ''
  const lines: string[] = [
    '【Run 调试】',
    `conversationId: ${d.conversationId}`,
    `runId: ${d.runId}`,
    `intent: ${d.effectiveIntentCode}`,
    `path: ${d.effectivePathCode}`,
    `planSource（harness 调试）: ${d.harnessDebugPlanSource}`,
    `timeSource: ${d.effectiveTimeWindowSource}`,
    `time: ${d.startDate} ~ ${d.endDate}`,
    `scopeType: ${d.scopeType}`,
    `visibleStores: ${d.visibleStores}`,
    `purchaseSourceType: ${d.purchaseSourceType}`,
    `mentionedStore: ${d.mentionedStore}`,
    '— 主查询 —',
    `queryScopeKind: ${d.queryScopeKind}`,
    `queryStoreIds: ${d.queryStoreIds}`,
    `queryRealDepartmentIds: ${d.queryRealDepartmentIds}`,
    `queryDistributerId: ${d.queryDistributerId}`,
    `storeToDepartmentIds: ${d.storeToDepartmentIds}（门店 id → 部门 id，JSON）`,
    '— SQL（department_id IN，含子部门）—',
    `expandedSqlDepartmentIds: ${d.expandedSqlDepartmentIds}`,
  ]
  if (d.effectiveSqlDepartmentIds !== d.expandedSqlDepartmentIds) {
    lines.push(`effectiveSqlDepartmentIds: ${d.effectiveSqlDepartmentIds}`)
  }
  lines.push(
    '— AnswerPlan（回答计划）—',
    `planSource: ${d.answerPlanPlanSource}`,
    d.dishProfitAnswerPlanPresentDisplay,
  )
  if (d.dishProfitAnswerPlanNote) {
    lines.push(d.dishProfitAnswerPlanNote)
  }
  lines.push(
    `type: ${d.dishProfitAnswerPlanType}`,
    `sortKey: ${d.dishProfitAnswerPlanSortKey}`,
    `sortDirection: ${d.dishProfitAnswerPlanSortDirection}`,
    `focusRows: ${d.dishProfitAnswerPlanFocusRows}`,
    `secondaryRows: ${d.dishProfitAnswerPlanSecondaryRows}`,
    `debug: ${d.dishProfitAnswerPlanDebug}`,
    '— Revenue AnswerPlan（营收回答计划）—',
    `planSource: ${d.revenueAnswerPlanPlanSource}`,
    d.revenueAnswerPlanPresentDisplay,
    `type / planType: ${d.revenueAnswerPlanType}`,
    `sortKey: ${d.revenueAnswerPlanSortKey}`,
    `sortDirection: ${d.revenueAnswerPlanSortDirection}`,
    `revenueChannel: ${d.revenueAnswerPlanRevenueChannel}`,
    `focusRows: ${d.revenueAnswerPlanFocusRows}`,
    `secondaryRows: ${d.revenueAnswerPlanSecondaryRows}`,
    `debug: ${d.revenueAnswerPlanDebug}`,
  )

  if (d.diagnosisPlanNotReturned) {
    lines.push('DiagnosisPlan: 未返回')
  } else {
    lines.push(
      '— DiagnosisPlan（新版 Harness）—',
      d.diagnosisPlanPresentDisplay,
      `diagnosisPlanType（扁平顶层）: ${d.diagnosisPlanFlatTypeDisplay}`,
      `type（JSON 体内 type / planType）: ${d.diagnosisPlanType}`,
      `diagnosisLevel: ${d.diagnosisPlanDiagnosisLevel}`,
      `summary: ${d.diagnosisPlanSummary}`,
      `focusFindings: ${d.diagnosisPlanFocusFindings}`,
      `evidenceRows: ${d.diagnosisPlanEvidenceRows}`,
      `riskRows: ${d.diagnosisPlanRiskRows}`,
      `actionSuggestions: ${d.diagnosisPlanActionSuggestions}`,
      `debug.consumedAnswerPlans: ${d.diagnosisPlanDebugConsumedAnswerPlans}`,
      `debug.missingAnswerPlans: ${d.diagnosisPlanDebugMissingAnswerPlans}`,
      `debug.undiagnosableReason: ${d.diagnosisPlanDebugUndiagnosableReason}`,
      `debug.fallbackUsed: ${d.diagnosisPlanDebugFallbackUsed}`,
    )
  }

  lines.push(
    '— 工具 / insight（若有）—',
    `usedBuildInsight: ${d.usedBuildInsight}`,
    `buildInsightRequest: ${d.buildInsightRequest}`,
    `buildInsightInputStoreRootIds: ${d.buildInsightInputStoreRootIds}`,
    `buildInsightInputDepartmentIdsAllowFilter: ${d.buildInsightInputDepartmentIdsAllowFilter}`,
    `dishesCount: ${d.dishesCount}`,
    `salesDishCount: ${d.salesDishCount}`,
    `riskLevel: ${d.riskLevel}`,
  )

  lines.push(
    '— Semantic Parse（LLM 原始语义）—',
    `rawIntentCode: ${d.rawIntentCode}`,
    `rawPathCode: ${d.rawPathCode}`,
    `rawStructuredIntentDetail: ${d.rawStructuredIntentDetail}`,
    `rawTimeAction: ${d.rawTimeAction}`,
    `rawScopeAction: ${d.rawScopeAction}`,
    `rawMentionedStore: ${d.rawMentionedStore}`,
    `rawSelectedTools: ${d.rawSelectedTools}`,
  )

  lines.push(
    '— Semantic Merge（语义合并）—',
    `previousScopeType: ${d.previousScopeType}`,
    `previousMentionedStore: ${d.previousMentionedStore}`,
    `currentScopeExplicit: ${d.currentScopeExplicit}`,
    `currentScopeSignal: ${d.currentScopeSignal}`,
    `scopeOverrideReason: ${d.scopeOverrideReason}`,
    `finalScopeType: ${d.finalScopeType}`,
    `finalMentionedStore: ${d.finalMentionedStore}`,
  )
  return lines.join('\n')
})

const rawJsonText = computed(() => {
  const raw = props.message.runDebugRaw
  if (raw === undefined || raw === null) return ''
  try {
    return JSON.stringify(raw, null, 2)
  } catch {
    return String(raw)
  }
})

/** SSE 浅合并后的摘要（含语义 v2 等任意后端下发的 summary 键）；与 GET 原始 JSON 互补 */
const sseSummaryKeys = computed(() => {
  const s = props.message.sseResolvedQueryContextSummary
  if (!s || typeof s !== 'object') return []
  return Object.keys(s)
})

const sseSummaryJsonText = computed(() => {
  const s = props.message.sseResolvedQueryContextSummary
  if (!s || typeof s !== 'object' || sseSummaryKeys.value.length === 0) return ''
  try {
    return JSON.stringify(s, null, 2)
  } catch {
    return String(s)
  }
})

async function onCopyReplay() {
  try {
    await copyHarnessReplayToClipboard(props.message)
    ElMessage.success('已复制 Replay JSON')
  } catch (e) {
    ElMessage.error(e instanceof Error ? e.message : '复制失败')
  }
}
</script>

<style scoped>
.run-debug {
  margin-top: 10px;
  border-top: 1px dashed #e5e7eb;
  padding-top: 8px;
}
.run-debug-collapse :deep(.el-collapse-item__header) {
  font-size: 12px;
  color: #6b7280;
  height: auto;
  min-height: 32px;
  line-height: 1.4;
  background: transparent;
}
.run-debug-collapse :deep(.el-collapse-item__wrap) {
  background: transparent;
  border: none;
}
.run-debug-title {
  font-weight: 600;
  color: #6b7280;
}
.run-debug-loading {
  margin-left: 8px;
  font-weight: 400;
  color: #9ca3af;
}
.run-debug-inner {
  font-size: 12px;
  color: #6b7280;
}
.run-debug-summary {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  line-height: 1.5;
  color: #6b7280;
  background: #f9fafb;
  border-radius: 6px;
  padding: 8px 10px;
  border: 1px solid #f3f4f6;
}
.run-debug-err {
  margin: 0 0 8px;
  color: #b45309;
  font-size: 11px;
  line-height: 1.5;
}
.run-debug-meta {
  color: #9ca3af;
}
.run-debug-harness {
  margin: 0 0 8px;
  font-size: 11px;
  line-height: 1.5;
  color: #57534e;
  background: #fffbeb;
  border: 1px solid #fde68a;
  border-radius: 6px;
  padding: 8px 10px;
}
.run-debug-muted {
  margin: 0;
  color: #9ca3af;
  font-size: 11px;
}
.run-debug-actions {
  margin: 10px 0 6px;
}
.run-debug-raw-collapse {
  margin-top: 8px;
}
.run-debug-raw-collapse :deep(.el-collapse-item__header) {
  font-size: 11px;
  color: #9ca3af;
}
.run-debug-raw {
  margin: 0;
  max-height: 240px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 10px;
  line-height: 1.45;
  color: #4b5563;
  background: #f3f4f6;
  border-radius: 6px;
  padding: 8px;
}
</style>
