<template>
  <el-card shadow="never" class="panel">
    <template #header>
      <div class="head">
        <span>Agent 执行过程</span>
        <el-button v-if="steps.length" size="small" text type="primary" @click="$emit('clear')">
          清空
        </el-button>
      </div>
    </template>
    <div v-if="!steps.length" class="empty muted">发送消息后，这里将展示步骤时间线（SSE / Mock）。</div>
    <AgentStepTimeline v-else :steps="steps" />
  </el-card>
</template>

<script setup lang="ts">
import type { AgentStepEvent } from '@/types/agent'
import AgentStepTimeline from '@/components/agent/AgentStepTimeline.vue'

defineProps<{ steps: AgentStepEvent[] }>()
defineEmits<{ clear: [] }>()
</script>

<style scoped>
.panel {
  height: 100%;
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.empty {
  padding: 8px 0;
}
</style>
