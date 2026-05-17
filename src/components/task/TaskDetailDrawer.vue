<template>
  <el-drawer
    :model-value="visible"
    title="任务详情"
    size="420px"
    destroy-on-close
    @update:model-value="$emit('update:visible', $event)"
  >
    <el-skeleton v-if="loading" :rows="6" animated />
    <template v-else-if="task">
      <el-descriptions :column="1" border>
        <el-descriptions-item label="标题">{{ task.title }}</el-descriptions-item>
        <el-descriptions-item label="说明">
          <div class="desc">{{ task.description || '—' }}</div>
        </el-descriptions-item>
        <el-descriptions-item label="负责人">{{ task.assignee }}</el-descriptions-item>
        <el-descriptions-item label="门店">{{ task.store }}</el-descriptions-item>
        <el-descriptions-item label="优先级">{{ task.priority }}</el-descriptions-item>
        <el-descriptions-item label="状态">{{ task.status }}</el-descriptions-item>
        <el-descriptions-item label="截止时间">{{ formatDateTime(task.dueAt) }}</el-descriptions-item>
        <el-descriptions-item label="来源">{{ task.source }}</el-descriptions-item>
      </el-descriptions>
    </template>
    <el-empty v-else description="未能加载任务" />
  </el-drawer>
</template>

<script setup lang="ts">
import type { TaskItem } from '@/types/task'
import { formatDateTime } from '@/utils/format'

defineProps<{
  visible: boolean
  loading: boolean
  task: TaskItem | null
}>()

defineEmits<{ 'update:visible': [value: boolean] }>()
</script>

<style scoped>
.desc {
  white-space: pre-wrap;
  line-height: 1.6;
}
</style>
