<template>
  <div class="pin-note-sidebar">
    <!-- 头部 -->
    <div class="sidebar-header">
      <span class="sidebar-title">工作沉淀</span>
      <el-button v-if="!embedded" text size="small" @click="$emit('close')">
        <el-icon><Close /></el-icon>
      </el-button>
    </div>

    <!-- 内容区 -->
    <div class="sidebar-body">
      <!-- 笔记详情 -->
      <template v-if="currentNote">
        <NoteDetail
          :note="currentNote"
          @back="clearSelection"
          @save="handleUpdateNote"
        />
      </template>

      <!-- 图钉详情 -->
      <template v-else-if="currentPin">
        <div class="pin-detail">
          <div class="detail-header-inline">
            <el-button text @click="clearSelection">
              <el-icon><ArrowLeft /></el-icon>
              返回
            </el-button>
            <div class="detail-actions">
              <el-button size="small" @click="handlePromotePin">升级为笔记</el-button>
              <el-button size="small" type="danger" plain @click="handleDeletePin">删除</el-button>
            </div>
          </div>
          <h3 class="pin-detail-title">{{ currentPin.title }}</h3>
          <div class="pin-detail-meta">
            <el-tag size="small" type="warning">图钉</el-tag>
            <span>{{ formatTime(currentPin.createdAt) }}</span>
            <span v-if="currentPin.sourceSnapshot?.sourceType === 'MESSAGE' || currentPin.sourceSnapshot?.messageId" class="source-tag">来源：回答</span>
            <span v-else-if="currentPin.sourceSnapshot?.runId" class="source-tag">Run #{{ currentPin.sourceSnapshot.runId }}</span>
          </div>
          <div class="pin-detail-content">
            {{ currentPin.sourceSnapshot.sourceTextSnapshot }}
          </div>
        </div>
      </template>

      <!-- 列表：本会话图钉 + 本会话笔记（无 Tab；非 Agent 过程） -->
      <template v-else>
        <div class="section">
          <div class="section-title-row">
            <el-icon class="section-icon"><LocationFilled /></el-icon>
            <span class="section-heading">图钉</span>
            <el-badge :value="store.activePins.length" :hidden="!store.activePins.length" class="section-badge" />
          </div>
          <div class="section-body">
            <div v-if="store.loading.pins" class="loading">
              <el-icon class="is-loading"><Loading /></el-icon>
              加载中...
            </div>
            <div v-else-if="!store.activePins.length" class="empty">
              <span>暂无图钉</span>
            </div>
            <PinItem
              v-for="pin in store.activePins"
              :key="pin.id"
              :pin="pin"
              @view="viewPin"
              @promote="handlePromotePin"
              @delete="handleDeletePin"
            />
          </div>
        </div>

        <div class="section section-notes">
          <div class="section-title-row">
            <el-icon class="section-icon note-icon"><Document /></el-icon>
            <span class="section-heading">笔记</span>
            <el-badge :value="store.activeNotes.length" :hidden="!store.activeNotes.length" class="section-badge" />
          </div>
          <div class="section-body">
            <div v-if="store.loading.notes" class="loading">
              <el-icon class="is-loading"><Loading /></el-icon>
              加载中...
            </div>
            <div v-else-if="!store.activeNotes.length" class="empty">
              <span>暂无笔记</span>
            </div>
            <NoteItem
              v-for="note in store.activeNotes"
              :key="note.id"
              :note="note"
              @view="viewNote"
              @delete="handleDeleteNote"
            />
          </div>
        </div>
      </template>
    </div>

    <!-- 保存笔记弹窗（图钉升格等） -->
    <SaveNoteDialog
      v-model="saveDialogVisible"
      :initial-title="saveDialogTitle"
      :initial-content="saveDialogContent"
      :source="saveDialogSource"
      :from-pin-id="saveDialogPinId"
      @save="handleSaveNote"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { Close, ArrowLeft, LocationFilled, Document, Loading } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { usePinNoteStore } from '@/stores/pinNoteStore'
import type { Pin, WorkNote, SourceSnapshot } from '@/types/pinNote'
import PinItem from './PinItem.vue'
import NoteItem from './NoteItem.vue'
import NoteDetail from './NoteDetail.vue'
import SaveNoteDialog from './SaveNoteDialog.vue'

const props = defineProps<{
  conversationId: number | null
  /** 嵌入业务顾问右栏：隐藏关闭按钮 */
  embedded?: boolean
}>()

defineEmits<{
  close: []
}>()

const store = usePinNoteStore()

const currentNote = ref<WorkNote | null>(null)
const currentPin = ref<Pin | null>(null)

// 保存笔记弹窗
const saveDialogVisible = ref(false)
const saveDialogTitle = ref('')
const saveDialogContent = ref('')
const saveDialogSource = ref<SourceSnapshot | null>(null)
const saveDialogPinId = ref<number | undefined>(undefined)

// 切换会话时清空详情；列表由主页面根据 currentConversationId 调用 loadForConversation 刷新
watch(
  () => props.conversationId,
  () => {
    clearSelection()
  },
)

function clearSelection() {
  currentNote.value = null
  currentPin.value = null
  store.clearSelection()
}

function viewPin(pin: Pin) {
  currentPin.value = pin
}

function viewNote(note: WorkNote) {
  currentNote.value = note
}

async function handleDeletePin(pin?: Pin) {
  const target = pin || currentPin.value
  if (!target) return
  try {
    await store.removePin(target.id)
    if (currentPin.value?.id === target.id) {
      clearSelection()
    }
  } catch (e) {
    // error handled in store
  }
}

async function handlePromotePin(pin?: Pin) {
  const target = pin || currentPin.value
  if (!target) return
  try {
    const note = await store.promotePinToNote(target.id)
    if (currentPin.value?.id === target.id) {
      currentNote.value = note
    }
  } catch (e) {
    // error handled in store
  }
}

async function handleDeleteNote(note?: WorkNote) {
  const target = note || currentNote.value
  if (!target) return
  try {
    await store.removeNote(target.id)
    if (currentNote.value?.id === target.id) {
      clearSelection()
    }
  } catch (e) {
    // error handled in store
  }
}

async function handleUpdateNote(title: string, content: string) {
  if (!currentNote.value) return
  try {
    await store.updateNote(currentNote.value.id, title, content)
    currentNote.value = store.currentNote
  } catch (e) {
    // error handled in store
  }
}

async function handleSaveNote(title: string, content: string, source: SourceSnapshot | null | undefined, fromPinId?: number) {
  if (!props.conversationId) {
    ElMessage.warning('请先选择会话')
    return
  }
  try {
    await store.createNote(String(props.conversationId), title, content, source ?? undefined, fromPinId)
    saveDialogVisible.value = false
  } catch (e) {
    // error handled in store
  }
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString('zh-CN')
}

// 暴露方法给外部调用（用于从 Run 保存笔记）
defineExpose({
  /** 从 Run 创建笔记 */
  saveFromRun(title: string, content: string, source: SourceSnapshot) {
    saveDialogTitle.value = title
    saveDialogContent.value = content
    saveDialogSource.value = source
    saveDialogPinId.value = undefined
    saveDialogVisible.value = true
  },
})
</script>

<style scoped>
.pin-note-sidebar {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #fff;
}
.sidebar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-bottom: 1px solid #e5e7eb;
  flex-shrink: 0;
}
.sidebar-title {
  font-size: 14px;
  font-weight: 600;
  color: #111827;
}
.sidebar-body {
  flex: 1;
  overflow: auto;
  padding: 8px 0;
}
.section {
  margin-bottom: 16px;
}
.section-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px 6px;
  font-size: 13px;
  font-weight: 600;
  color: #374151;
}
.section-heading {
  flex: 1;
}
.section-badge :deep(.el-badge__content) {
  position: relative;
  transform: none;
  top: auto;
  right: auto;
}
.section-icon {
  font-size: 14px;
}
.section-icon.note-icon {
  color: #3b82f6;
}
.section-body {
  padding: 4px 8px;
}
.section-notes {
  border-top: 1px solid #f3f4f6;
  padding-top: 8px;
}
.loading,
.empty {
  padding: 16px;
  text-align: center;
  color: #9ca3af;
  font-size: 12px;
}
.loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
.source-tag {
  margin-left: 4px;
  font-size: 12px;
  color: #6b7280;
}
.pin-detail {
  padding: 12px;
}
.detail-header-inline {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.detail-actions {
  display: flex;
  gap: 8px;
}
.pin-detail-title {
  margin: 0 0 8px;
  font-size: 16px;
  font-weight: 600;
  color: #111827;
}
.pin-detail-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-size: 12px;
  color: #6b7280;
}
.pin-detail-content {
  font-size: 13px;
  line-height: 1.6;
  color: #374151;
  background: #f9fafb;
  padding: 12px;
  border-radius: 8px;
  max-height: 300px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-all;
}
</style>
