<template>
  <div class="note-detail">
    <!-- 头部 -->
    <div class="detail-header">
      <el-button text @click="$emit('back')">
        <el-icon><ArrowLeft /></el-icon>
        返回
      </el-button>
      <div class="header-actions">
        <template v-if="!editing">
          <el-button type="primary" @click="startEdit">编辑</el-button>
        </template>
        <template v-else>
          <el-button @click="cancelEdit">取消</el-button>
          <el-button type="primary" :loading="saving" @click="saveNote">保存</el-button>
        </template>
      </div>
    </div>

    <!-- 编辑模式 -->
    <div v-if="editing" class="edit-form">
      <el-input v-model="editTitle" placeholder="笔记标题" size="large" class="title-input" />
      <el-input
        v-model="editContent"
        type="textarea"
        :rows="12"
        placeholder="笔记内容（支持 Markdown）"
        class="content-input"
      />
    </div>

    <!-- 查看模式 -->
    <div v-else class="view-mode">
      <h2 class="note-title">{{ note.title }}</h2>
      <div class="note-time">更新于 {{ formatTime(note.updatedAt) }}</div>

      <div class="note-content markdown-body" v-html="renderedContent" />

      <!-- 来源信息 -->
      <div v-if="note.primarySource" class="source-section">
        <div class="source-title">
          <el-icon><Link /></el-icon>
          来源信息
        </div>
        <div class="source-card">
          <div class="source-header">
            <span class="source-type">
              {{ getSourceTypeLabel(note.primarySource.sourceType) }}
            </span>
            <span v-if="note.primarySource.sourceAgentName" class="source-agent">
              {{ note.primarySource.sourceAgentName }}
            </span>
          </div>
          <div class="source-preview">
            {{ note.primarySource.sourceAnswerPreview }}
          </div>
          <div class="source-snapshot">
            <div class="snapshot-label">完整快照：</div>
            <div class="snapshot-content">{{ note.primarySource.sourceTextSnapshot }}</div>
          </div>
          <div class="source-meta">
            {{ formatTime(note.primarySource.sourceCreatedAt) }}
          </div>
        </div>
      </div>
      <div v-else class="no-source">
        <el-icon><Document /></el-icon>
        此笔记无来源（手动创建的笔记）
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { ArrowLeft, Link, Document } from '@element-plus/icons-vue'
import MarkdownIt from 'markdown-it'
import type { WorkNote } from '@/types/pinNote'

const props = defineProps<{
  note: WorkNote
}>()

const emit = defineEmits<{
  back: []
  save: [title: string, content: string]
}>()

const editing = ref(false)
const saving = ref(false)
const editTitle = ref(props.note.title)
const editContent = ref(props.note.content)

const md = new MarkdownIt({ html: false, linkify: true, breaks: true })

const renderedContent = computed(() => {
  return md.render(props.note.content || '')
})

function startEdit() {
  editTitle.value = props.note.title
  editContent.value = props.note.content
  editing.value = true
}

function cancelEdit() {
  editing.value = false
}

async function saveNote() {
  if (!editTitle.value.trim()) {
    return
  }
  saving.value = true
  try {
    emit('save', editTitle.value, editContent.value)
    editing.value = false
  } finally {
    saving.value = false
  }
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString('zh-CN')
}

function getSourceTypeLabel(type: string): string {
  const map: Record<string, string> = {
    RUN: 'Run 来源',
    MESSAGE: '消息来源',
    SELECTION: '选中文本来源',
  }
  return map[type] || type
}
</script>

<style scoped>
.note-detail {
  height: 100%;
  display: flex;
  flex-direction: column;
}
.detail-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-bottom: 1px solid #e5e7eb;
  flex-shrink: 0;
}
.header-actions {
  display: flex;
  gap: 8px;
}
.edit-form {
  flex: 1;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow: auto;
}
.title-input {
  font-size: 16px;
  font-weight: 600;
}
.content-input {
  flex: 1;
}
.content-input :deep(.el-textarea__inner) {
  font-family: 'Monaco', 'Menlo', monospace;
  font-size: 13px;
  line-height: 1.6;
}
.view-mode {
  flex: 1;
  padding: 16px 12px;
  overflow: auto;
}
.note-title {
  margin: 0 0 8px;
  font-size: 18px;
  font-weight: 700;
  color: #111827;
}
.note-time {
  font-size: 12px;
  color: #6b7280;
  margin-bottom: 16px;
}
.note-content {
  line-height: 1.7;
  color: #374151;
}
.note-content :deep(h1),
.note-content :deep(h2),
.note-content :deep(h3) {
  margin-top: 1.2em;
  margin-bottom: 0.5em;
  font-weight: 600;
}
.note-content :deep(p) {
  margin: 0.5em 0;
}
.note-content :deep(code) {
  background: #f3f4f6;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 0.9em;
}
.source-section {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid #e5e7eb;
}
.source-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: #6b7280;
  margin-bottom: 10px;
}
.source-card {
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  padding: 12px;
}
.source-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.source-type {
  font-size: 11px;
  font-weight: 600;
  color: #3b82f6;
  background: #dbeafe;
  padding: 2px 8px;
  border-radius: 4px;
}
.source-agent {
  font-size: 12px;
  color: #6b7280;
}
.source-preview {
  font-size: 13px;
  color: #374151;
  line-height: 1.5;
  margin-bottom: 8px;
  padding: 8px;
  background: #fff;
  border-radius: 4px;
  border: 1px solid #e5e7eb;
}
.source-snapshot {
  margin-top: 8px;
}
.snapshot-label {
  font-size: 11px;
  color: #9ca3af;
  margin-bottom: 4px;
}
.snapshot-content {
  font-size: 12px;
  color: #6b7280;
  line-height: 1.5;
  max-height: 120px;
  overflow: auto;
  padding: 8px;
  background: #fff;
  border-radius: 4px;
  border: 1px solid #e5e7eb;
  white-space: pre-wrap;
  word-break: break-all;
}
.source-meta {
  margin-top: 8px;
  font-size: 11px;
  color: #9ca3af;
  text-align: right;
}
.no-source {
  margin-top: 24px;
  padding: 16px;
  text-align: center;
  color: #9ca3af;
  font-size: 13px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
</style>
