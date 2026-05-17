<template>
  <div>
    <div class="page-title">任务督办</div>
    <el-card shadow="never">
      <div class="toolbar">
        <el-button type="primary" @click="load">刷新</el-button>
        <el-button @click="create">创建任务（Mock）</el-button>
      </div>
      <el-table
        v-loading="task.loading"
        :data="task.items"
        border
        highlight-current-row
        class="task-table"
        style="width: 100%; margin-top: 12px"
        @row-click="onRowClick"
      >
        <el-table-column label="操作" width="88" fixed="left">
          <template #default="{ row }">
            <el-button link type="primary" @click.stop="openDetail(row)">详情</el-button>
          </template>
        </el-table-column>
        <el-table-column prop="title" label="标题" min-width="200" show-overflow-tooltip />
        <el-table-column prop="assignee" label="负责人" width="110" />
        <el-table-column prop="store" label="门店" width="110" />
        <el-table-column prop="priority" label="优先级" width="100" />
        <el-table-column prop="status" label="状态" width="110" />
        <el-table-column prop="dueAt" label="截止时间" min-width="170" />
        <el-table-column prop="source" label="来源" min-width="140" />
      </el-table>
    </el-card>

    <TaskDetailDrawer
      v-model:visible="detailVisible"
      :loading="detailLoading"
      :task="detailTask"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useTaskStore } from '@/stores/taskStore'
import { createTask, getTaskDetail } from '@/api/taskApi'
import type { TaskItem } from '@/types/task'
import TaskDetailDrawer from '@/components/task/TaskDetailDrawer.vue'

const task = useTaskStore()
const detailVisible = ref(false)
const detailLoading = ref(false)
const detailTask = ref<TaskItem | null>(null)

onMounted(() => load())

async function load() {
  await task.load()
}

async function create() {
  await createTask({ title: '（Mock）新建整改任务', description: '来自任务页快捷创建' })
  ElMessage.success('已创建')
  await load()
}

function onRowClick(row: TaskItem) {
  openDetail(row)
}

async function openDetail(row: TaskItem) {
  detailVisible.value = true
  detailLoading.value = true
  detailTask.value = null
  try {
    detailTask.value = await getTaskDetail(row.id)
  } catch (e) {
    ElMessage.error(e instanceof Error ? e.message : String(e))
    detailVisible.value = false
  } finally {
    detailLoading.value = false
  }
}
</script>

<style scoped>
.toolbar {
  display: flex;
  gap: 8px;
}
.task-table :deep(tbody tr) {
  cursor: pointer;
}
</style>
