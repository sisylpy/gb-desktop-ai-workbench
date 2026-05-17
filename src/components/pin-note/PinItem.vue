<template>
  <div class="pin-item" @click="$emit('view', pin)">
    <div class="pin-item-header">
      <el-icon class="pin-icon"><LocationFilled /></el-icon>
      <span class="pin-title" :title="pin.title">{{ pin.title }}</span>
      <el-dropdown trigger="click" @command="handleCommand" @click.stop>
        <el-button text size="small" class="more-btn">
          <el-icon><MoreFilled /></el-icon>
        </el-button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="view">查看详情</el-dropdown-item>
            <el-dropdown-item command="promote">升级为笔记</el-dropdown-item>
            <el-dropdown-item command="delete" divided>删除</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>
    <div class="pin-meta">
      <span v-if="pin.sourceSnapshot.sourceType === 'MESSAGE' || pin.sourceSnapshot.messageId">来源：回答</span>
      <span v-else-if="pin.sourceSnapshot.runId">Run #{{ pin.sourceSnapshot.runId }}</span>
      <span v-else-if="pin.sourceSnapshot.sourceType === 'SELECTION'">选中文本</span>
      <span class="pin-time">{{ formatTime(pin.createdAt) }}</span>
    </div>
    <div class="pin-preview" :title="pin.sourceSnapshot.sourceAnswerPreview">
      {{ pin.sourceSnapshot.sourceAnswerPreview }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { LocationFilled, MoreFilled } from '@element-plus/icons-vue'
import { ElMessageBox } from 'element-plus'
import type { Pin } from '@/types/pinNote'

const props = defineProps<{
  pin: Pin
}>()

const emit = defineEmits<{
  view: [pin: Pin]
  promote: [pin: Pin]
  delete: [pin: Pin]
}>()

function handleCommand(command: string) {
  if (command === 'view') {
    emit('view', props.pin)
  } else if (command === 'promote') {
    emit('promote', props.pin)
  } else if (command === 'delete') {
    ElMessageBox.confirm('确定要删除这个图钉吗？', '删除图钉', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
    }).then(() => {
      emit('delete', props.pin)
    }).catch(() => {})
  }
}

function formatTime(iso: string): string {
  const d = new Date(iso)
  const now = new Date()
  const diff = now.getTime() - d.getTime()
  const minutes = Math.floor(diff / 60000)
  if (minutes < 1) return '刚刚'
  if (minutes < 60) return `${minutes}分钟前`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}小时前`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}天前`
  return d.toLocaleDateString('zh-CN')
}
</script>

<style scoped>
.pin-item {
  padding: 10px 12px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.15s;
  border: 1px solid transparent;
}
.pin-item:hover {
  background: #f3f4f6;
  border-color: #e5e7eb;
}
.pin-item-header {
  display: flex;
  align-items: center;
  gap: 6px;
}
.pin-icon {
  color: #f59e0b;
  flex-shrink: 0;
}
.pin-title {
  flex: 1;
  font-size: 13px;
  font-weight: 600;
  color: #111827;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.more-btn {
  flex-shrink: 0;
  opacity: 0;
  transition: opacity 0.15s;
}
.pin-item:hover .more-btn {
  opacity: 1;
}
.pin-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  font-size: 11px;
  color: #6b7280;
}
.pin-time {
  margin-left: auto;
}
.pin-preview {
  margin-top: 6px;
  font-size: 12px;
  color: #6b7280;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
</style>
