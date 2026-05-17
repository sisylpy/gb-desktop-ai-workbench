<template>
  <el-timeline>
    <el-timeline-item
      v-for="(s, idx) in steps"
      :key="idx"
      :timestamp="formatDateTime(s.timestamp)"
      :type="timelineType(s.status)"
      placement="top"
    >
      <div class="step-line">
        <el-tag size="small" effect="plain">{{ s.event }}</el-tag>
        <span class="text">{{ s.displayText }}</span>
      </div>
      <div v-if="s.agent || s.tool" class="meta muted">
        <span v-if="s.agent">Agent: {{ s.agent }}</span>
        <span v-if="s.tool"> · Tool: {{ s.tool }}</span>
      </div>
    </el-timeline-item>
  </el-timeline>
</template>

<script setup lang="ts">
import type { AgentStepEvent } from '@/types/agent'
import { formatDateTime } from '@/utils/format'

defineProps<{ steps: AgentStepEvent[] }>()

function timelineType(status: AgentStepEvent['status']): 'primary' | 'success' | 'warning' | 'danger' | 'info' {
  if (status === 'failed') return 'danger'
  if (status === 'cancelled') return 'info'
  if (status === 'running') return 'warning'
  if (status === 'success') return 'success'
  return 'info'
}
</script>

<style scoped>
.step-line {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.text {
  color: #111827;
}
.meta {
  margin-top: 4px;
  font-size: 12px;
}
</style>
