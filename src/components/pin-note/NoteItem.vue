<template>
  <div class="note-item" @click="$emit('view', note)">
    <div class="note-item-header">
      <el-icon class="note-icon"><Document /></el-icon>
      <span class="note-title" :title="note.title">{{ note.title }}</span>
      <el-dropdown trigger="click" @command="handleCommand" @click.stop>
        <el-button text size="small" class="more-btn">
          <el-icon><MoreFilled /></el-icon>
        </el-button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="view">查看</el-dropdown-item>
            <el-dropdown-item command="delete" divided>删除</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>
    <div class="note-meta">
      <span v-if="note.primarySource">
        <span v-if="note.primarySource.sourceType === 'MESSAGE' || note.primarySource.messageId">来源：回答</span>
        <span v-else-if="note.primarySource.runId">来源：Run #{{ note.primarySource.runId }}</span>
        <span v-else-if="note.primarySource.sourceType === 'SELECTION'">来源：选中文本</span>
        <span v-else>来源：消息</span>
      </span>
      <span v-else class="no-source">无来源</span>
      <span class="note-time">{{ formatTime(note.updatedAt) }}</span>
    </div>
    <div class="note-preview" v-if="note.content">
      {{ getPreview(note.content) }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { Document, MoreFilled } from '@element-plus/icons-vue'
import { ElMessageBox } from 'element-plus'
import type { WorkNote } from '@/types/pinNote'

const props = defineProps<{
  note: WorkNote
}>()

const emit = defineEmits<{
  view: [note: WorkNote]
  delete: [note: WorkNote]
}>()

function handleCommand(command: string) {
  if (command === 'view') {
    emit('view', props.note)
  } else if (command === 'delete') {
    ElMessageBox.confirm('确定要删除这篇笔记吗？', '删除笔记', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
    }).then(() => {
      emit('delete', props.note)
    }).catch(() => {})
  }
}

function getPreview(content: string): string {
  // 去掉 Markdown 标题符号，只取纯文本前100字
  const text = content.replace(/^#+\s*/gm, '').replace(/\*\*/g, '').trim()
  return text.length > 80 ? text.slice(0, 80) + '...' : text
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
.note-item {
  padding: 10px 12px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.15s;
  border: 1px solid transparent;
}
.note-item:hover {
  background: #f3f4f6;
  border-color: #e5e7eb;
}
.note-item-header {
  display: flex;
  align-items: center;
  gap: 6px;
}
.note-icon {
  color: #3b82f6;
  flex-shrink: 0;
}
.note-title {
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
.note-item:hover .more-btn {
  opacity: 1;
}
.note-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  font-size: 11px;
  color: #6b7280;
}
.no-source {
  color: #9ca3af;
  font-style: italic;
}
.note-time {
  margin-left: auto;
}
.note-preview {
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
