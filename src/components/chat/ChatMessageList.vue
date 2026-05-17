<template>
  <div class="list">
    <MessageRow
      v-for="m in messages"
      :key="m.messageId ?? m.localId ?? m.id"
      :message="m"
      :is-pinning="isMessagePinning(m)"
      :is-saving-note="isMessageSavingNote(m)"
      :consultant-followup-workflows="consultantFollowupWorkflows"
      :consultant-followup-busy="consultantFollowupBusy"
      :consultant-followup-advisor-id="consultantFollowupAdvisorId"
      :consultant-assistant-request-busy="consultantAssistantRequestBusy"
      :consultant-workflow-card-refreshing-workflow-run-id="
        consultantWorkflowCardRefreshingWorkflowRunId
      "
      @pin="$emit('pin', m)"
      @save-note="$emit('save-note', m)"
      @consultant-followup-run="$emit('consultant-followup-run', $event)"
      @consultant-workflow-card-refresh="$emit('consultant-workflow-card-refresh', $event)"
      @consultant-workflow-card-interpret="$emit('consultant-workflow-card-interpret', $event)"
    />
  </div>
</template>

<script setup lang="ts">
import type { AdvisorWorkflowBinding } from '@/types/advisor'
import type { AiMessage } from '@/types/ai'
import MessageRow from '@/components/chat/MessageRow.vue'

const props = defineProps<{
  messages: AiMessage[]
  pinningMessageIds?: Set<number>
  savingNoteMessageIds?: Set<number>
  /** D-Advisor-05：当前顾问会话内，每条助手消息后缀推荐工作流按钮（已由父切片） */
  consultantFollowupWorkflows?: AdvisorWorkflowBinding[]
  consultantFollowupBusy?: boolean
  consultantFollowupAdvisorId?: number | null
  /** 顾问 AiRun POST/轮询进行时，禁用工作流卡片的「解读」 */
  consultantAssistantRequestBusy?: boolean
  consultantWorkflowCardRefreshingWorkflowRunId?: number | null
}>()

defineEmits<{
  pin: [message: AiMessage]
  'save-note': [message: AiMessage]
  'consultant-followup-run': [binding: AdvisorWorkflowBinding]
  'consultant-workflow-card-refresh': [message: AiMessage]
  'consultant-workflow-card-interpret': [message: AiMessage]
}>()

function isMessagePinning(message: AiMessage): boolean {
  if (message.messageId == null) return false
  return props.pinningMessageIds?.has(Number(message.messageId)) ?? false
}

function isMessageSavingNote(message: AiMessage): boolean {
  if (message.messageId == null) return false
  return props.savingNoteMessageIds?.has(Number(message.messageId)) ?? false
}
</script>

<style scoped>
.list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 4px 16px;
}
</style>
