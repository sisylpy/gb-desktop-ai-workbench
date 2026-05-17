<template>
  <div class="chat-page">
    <el-container class="wrap">
      <el-aside width="280px" class="conv">
        <div class="conv-head">
          <span class="conv-head-title">会话</span>
          <el-button type="primary" link size="small" @click="onNewChat">新建对话</el-button>
        </div>
        <el-scrollbar>
          <!-- 加载状态 -->
          <div v-if="chat.conversationLoading" class="conv-loading">
            <el-icon class="is-loading"><Loading /></el-icon>
            加载中...
          </div>
          <!-- 会话列表 -->
          <div
            v-for="c in visibleConversationList"
            :key="c.localId"
            class="conv-item"
            :class="{ active: c.localId === chat.selectedConversationLocalId, 'is-pinned': c.pinned }"
            @click="onSelectConversation(c)"
          >
            <div class="conv-item-top">
              <!-- 置顶图标 -->
              <el-icon v-if="c.pinned" class="conv-item-pin" color="#E6A23C"><Star /></el-icon>
              <div class="conv-item-title">{{ c.title }}</div>
            </div>
            <!-- 预览文字 -->
            <div v-if="c.previewText" class="conv-item-preview">{{ c.previewText }}</div>
            <div v-else-if="c.isLocal" class="conv-item-meta conv-item-meta-muted">草稿（首轮将建会话）</div>
            <div v-else class="conv-item-meta conv-item-meta-muted">暂无消息</div>
            <!-- 标签 -->
            <div v-if="c.tags?.length" class="conv-item-tags">
              <el-tag
                v-for="tag in c.tags"
                :key="tag.tagId"
                size="small"
                :color="tag.color"
                style="color: white; padding: 0 4px; font-size: 10px; height: 18px;"
              >
                {{ tag.name }}
              </el-tag>
            </div>
            <!-- 笔记本 -->
            <div v-if="c.notebooks?.length" class="conv-item-notebooks">
              <el-icon size="12"><Notebook /></el-icon>
              <span v-for="nb in c.notebooks" :key="nb.notebookId" class="conv-item-notebook-name">
                {{ nb.name }}
              </span>
            </div>
            <!-- 底部信息：时间 + 笔记标识 -->
            <div class="conv-item-bottom">
              <span class="conv-item-time">{{ formatTime(c.updatedAt) }}</span>
              <span v-if="c.hasNoteSummary" class="conv-item-note-badge">
                <el-icon><Document /></el-icon>笔记
              </span>
            </div>
          </div>
        </el-scrollbar>
      </el-aside>

      <el-container class="center">
        <el-main class="mid">
          <div class="chat-toolbar">
            <div class="chat-toolbar-left">
              <div class="chat-toolbar-title" :title="activeTitle">{{ activeTitle }}</div>
              <div v-if="chat.messagesLoading" class="chat-toolbar-loading">
                <el-icon class="is-loading"><Loading /></el-icon>
              </div>
            </div>
            <div class="chat-toolbar-right">
              <el-button type="primary" size="small" @click="onNewChat">
                新建对话
              </el-button>
              <el-button size="small" :type="chat.selectedConversation?.pinned ? 'warning' : 'default'" @click="chat.togglePin()">
                <el-icon><Star /></el-icon>
                {{ chat.selectedConversation?.pinned ? '取消置顶' : '置顶' }}
              </el-button>
              <el-popover
                placement="bottom"
                :width="240"
                trigger="click"
              >
                <template #reference>
                  <el-button size="small">
                    <el-icon><PriceTag /></el-icon>
                    标签
                  </el-button>
                </template>
                <div class="tag-dialog">
                  <div class="tag-dialog-title">添加标签</div>
                  <el-input v-model="tagName" placeholder="标签名称" size="small" />
                  <div class="tag-dialog-color">
                    <span>颜色：</span>
                    <el-color-picker v-model="tagColor" size="small" />
                  </div>
                  <div class="tag-dialog-actions">
                    <el-button size="small" @click="tagName = ''; tagColor = '#409EFF'">重置</el-button>
                    <el-button type="primary" size="small" @click="onAddTag">添加</el-button>
                  </div>
                  <div v-if="chat.selectedConversation?.tags?.length" class="tag-dialog-existing">
                    <span class="tag-dialog-existing-label">已有标签：</span>
                    <el-tag
                      v-for="tag in chat.selectedConversation.tags"
                      :key="tag.tagId"
                      size="small"
                      :color="tag.color"
                      style="color: white"
                    >
                      {{ tag.name }}
                    </el-tag>
                  </div>
                </div>
              </el-popover>
              <el-button size="small" @click="sidebarVisible = !sidebarVisible">
                <el-icon><Collection /></el-icon>
                {{ sidebarVisible ? '收起' : '工作沉淀' }}
              </el-button>
              <el-popover
                placement="bottom"
                :width="240"
                trigger="click"
              >
                <template #reference>
                  <el-button size="small">
                    <el-icon><Notebook /></el-icon>
                    笔记本
                  </el-button>
                </template>
                <div class="tag-dialog">
                  <div class="tag-dialog-title">加入笔记本</div>
                  <el-input v-model="notebookName" placeholder="笔记本名称" size="small" />
                  <div class="tag-dialog-actions">
                    <el-button size="small" @click="notebookName = ''">重置</el-button>
                    <el-button type="primary" size="small" @click="onAddNotebook">加入</el-button>
                  </div>
                  <div v-if="chat.selectedConversation?.notebooks?.length" class="tag-dialog-existing">
                    <span class="tag-dialog-existing-label">已加入：</span>
                    <el-tag
                      v-for="nb in chat.selectedConversation.notebooks"
                      :key="nb.notebookId"
                      size="small"
                      type="info"
                    >
                      {{ nb.name }}
                    </el-tag>
                  </div>
                </div>
              </el-popover>
            </div>
          </div>
          <el-scrollbar ref="chatScrollRef" class="chat-scroll">
            <ChatMessageList
              :messages="chat.currentMessages"
              :pinning-message-ids="pinningMessageIds"
              :saving-note-message-ids="savingNoteMessageIds"
              @pin="handlePin"
              @save-note="handleSaveNote"
            />
          </el-scrollbar>
        </el-main>
        <el-footer class="foot" height="auto">
          <ChatInputBox
            v-model="mode"
            :busy="busy"
            @send="onSend"
            @quick="onSend"
            @stop="chat.stopGeneratingByUser()"
          />
        </el-footer>
      </el-container>

      <!-- 工作沉淀侧栏（本会话图钉 + 笔记；不含 Agent 过程） -->
      <el-aside v-if="sidebarVisible" width="360px" class="right">
        <PinNoteSidebar
          :conversation-id="chat.currentConversationId"
          @close="sidebarVisible = false"
        />
      </el-aside>
    </el-container>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import type { ScrollbarInstance } from 'element-plus'
import { ElMessage } from 'element-plus'
import { Collection, Star, PriceTag, Loading, Notebook, Document } from '@element-plus/icons-vue'
import { useChatStore } from '@/stores/chatStore'
import { useSessionStore } from '@/stores/sessionStore'
import { pinMessage, unpinMessage } from '@/api/messagePinApi'
import { saveNoteFromMessage } from '@/api/messageNoteApi'
import { usePinNoteStore } from '@/stores/pinNoteStore'
import type { AiWorkspaceMode } from '@/types/ai'
import type { AiMessage } from '@/types/ai'
import type { ChatConversationListItem } from '@/stores/chatStore'
import ChatMessageList from '@/components/chat/ChatMessageList.vue'
import ChatInputBox from '@/components/chat/ChatInputBox.vue'
import PinNoteSidebar from '@/components/pin-note/PinNoteSidebar.vue'

const chat = useChatStore()
const session = useSessionStore()
const pinNote = usePinNoteStore()

/** 业务顾问工作台线程不进入主对话侧栏 */
const visibleConversationList = computed(() =>
  chat.conversationList.filter((c) => !c.consultantAdvisorId),
)
const chatScrollRef = ref<ScrollbarInstance>()
const sidebarVisible = ref(false)

// 标签相关
const tagName = ref('')
const tagColor = ref('#409EFF')
// 笔记本相关
const notebookName = ref('')
// 消息图钉加载中状态
const pinningMessageIds = ref(new Set<number>())
// 从聊天区「保存笔记」请求中
const savingNoteMessageIds = ref(new Set<number>())

// 切换服务端会话时同步加载本会话图钉 / 笔记列表（与左侧 noteSummary 无关）
watch(
  () => chat.currentConversationId,
  (cid) => {
    void pinNote.loadForConversation(cid)
  },
  { immediate: true },
)

// 消息里的 pinned/noted 与侧栏合并（列表接口 404 或晚于消息返回时仍一致）
watch(
  () => ({
    cid: chat.currentConversationId,
    loading: chat.messagesLoading,
    msgs: chat.currentMessages,
  }),
  ({ cid, loading, msgs }) => {
    if (cid == null || loading) return
    pinNote.mergeFromChatMessages(msgs, cid)
  },
  { deep: true },
)

// 页面加载时获取历史会话列表
onMounted(() => {
  void chat.fetchConversationList().then(() => {
    if (chat.selectedConversation?.consultantAdvisorId) {
      const next = chat.conversationList.find((c) => !c.consultantAdvisorId)
      if (next) void chat.selectConversationByLocalId(next.localId)
      else chat.createNewConversation()
    }
  })
})

// 选择会话
function onSelectConversation(item: ChatConversationListItem) {
  if (item.isLocal) {
    // 本地会话，直接切换
    chat.selectConversationByLocalId(item.localId)
  } else {
    // 服务端会话，加载消息
    if (item.serverConversationId) {
      chat.selectServerConversation(item.serverConversationId)
    }
  }
}

async function onAddTag() {
  if (!tagName.value.trim()) {
    return
  }
  await chat.addTag(tagName.value.trim(), tagColor.value)
  tagName.value = ''
}

async function onAddNotebook() {
  if (!notebookName.value.trim()) {
    return
  }
  await chat.addNotebook(notebookName.value.trim())
  notebookName.value = ''
}

// 格式化时间
function formatTime(isoString: string): string {
  if (!isoString) return ''
  const date = new Date(isoString)
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  const oneDay = 24 * 60 * 60 * 1000

  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`
  if (diff < oneDay) return `${Math.floor(diff / 3600000)}小时前`
  if (diff < 7 * oneDay) return `${Math.floor(diff / oneDay)}天前`

  return `${date.getMonth() + 1}/${date.getDate()}`
}

const activeTitle = computed(() => chat.selectedConversation?.title ?? 'AI 对话')

function onNewChat() {
  chat.createNewConversation()
  scrollChatToBottom()
}

const mode = computed({
  get: () => chat.workspaceMode,
  set: (v: AiWorkspaceMode) => chat.setWorkspaceMode(v),
})

const busy = computed(
  () => chat.streamingAssistantId !== null || chat.runLoading || chat.currentRunId !== null,
)

function scrollChatToBottom() {
  nextTick(() => {
    const bar = chatScrollRef.value
    const wrap = bar?.wrapRef
    if (!wrap) return
    bar.setScrollTop(wrap.scrollHeight)
  })
}

async function onSend(text: string) {
  await chat.sendUserMessage(text)
  scrollChatToBottom()
}

watch(
  () => chat.currentMessages,
  () => scrollChatToBottom(),
  { deep: true },
)

watch(
  () => chat.steps.length,
  () => scrollChatToBottom(),
)

watch(
  () => chat.selectedConversationLocalId,
  () => {
    chat.closeSseLocal('conversation_switch')
    scrollChatToBottom()
  },
)

function refreshSidebarPins() {
  const cid = chat.currentConversationId
  if (cid != null) void pinNote.fetchPins(String(cid))
}

function refreshSidebarNotes() {
  const cid = chat.currentConversationId
  if (cid != null) void pinNote.fetchNotes(String(cid))
}

/** 处理消息图钉 (Answer Pin)
 * 注意：这里和左侧会话列表置顶(pinned)是两种不同的功能
 * - Conversation Pin: 左侧列表置顶，调用 chat.togglePin() -> /api/ai/conversations/{id}/pin
 * - Answer Pin: 聊天区消息图钉，绑定到 messageId -> /api/ai/messages/{messageId}/pin
 */
async function handlePin(message: AiMessage) {
  console.log('[AnswerPin] handlePin message:', {
    messageId: message?.messageId,
    role: message?.role,
    runId: message?.runId,
    pinned: message?.pinned,
    pinId: message?.pinId,
    content: message?.content?.slice?.(0, 30),
  })

  if (!message || message.role !== 'assistant') return

  const mid = Number(message.messageId)
  if (!Number.isFinite(mid) || mid <= 0) {
    console.warn('[AnswerPin] assistant message missing server messageId:', message)
    ElMessage.warning('消息尚未同步到服务端，无法图钉')
    return
  }

  // 防重复点击
  if (pinningMessageIds.value.has(mid)) return
  pinningMessageIds.value.add(mid)

  try {
    const userId = session.userId
    const latestMessage = chat.currentMessages.find((m) => Number(m.messageId) === mid)
    const currentPinned = latestMessage?.pinned ?? message.pinned ?? false
    console.log('[AnswerPin] currentPinned from store:', currentPinned, 'api messageId:', mid)

    if (currentPinned) {
      console.log('[Answer Pin] unpin message:', mid)
      const res = await unpinMessage(mid, userId)
      if (res.code === 0) {
        updateMessagePinState(mid, false, null)
        ElMessage.success('已取消图钉')
        refreshSidebarPins()
      } else {
        ElMessage.error('取消图钉失败')
      }
    } else {
      console.log('[Answer Pin] pin message:', mid)
      const res = await pinMessage(mid, userId)
      if (res.code === 0) {
        updateMessagePinState(mid, res.data.pinned, res.data.pinId)
        if (res.data.duplicated) {
          ElMessage.info('该消息已在图钉中')
        } else {
          ElMessage.success('已添加图钉')
        }
        refreshSidebarPins()
      } else {
        ElMessage.error('添加图钉失败')
      }
    }
  } catch (e) {
    console.error('[Answer Pin] error:', e)
    ElMessage.error('操作失败')
  } finally {
    pinningMessageIds.value.delete(mid)
  }
}

/** 局部更新消息的图钉状态 */
function updateMessagePinState(messageId: number, pinned: boolean, pinId: number | null) {
  const convLocalId = chat.selectedConversationLocalId
  if (!convLocalId) return
  const messages = chat.messagesByConversationId[convLocalId]
  if (!messages) return
  const msg = messages.find((m) => Number(m.messageId) === Number(messageId))
  if (msg) {
    msg.pinned = pinned
    msg.pinId = pinId
  }
}

/** 聊天区 assistant 回答 → 保存工作笔记（绑定 messageId，与侧栏/图钉升格流程无关） */
async function handleSaveNote(message: AiMessage) {
  console.log('[AnswerNote] handleSaveNote message:', {
    messageId: message?.messageId,
    role: message?.role,
    runId: message?.runId,
    noted: message?.noted,
    noteId: message?.noteId,
    content: message?.content?.slice?.(0, 30),
  })

  if (!message || message.role !== 'assistant') return

  const mid = Number(message.messageId)
  if (!Number.isFinite(mid) || mid <= 0) {
    console.warn('[AnswerNote] assistant message missing server messageId:', message)
    ElMessage.warning('消息尚未同步到服务端，无法保存笔记')
    return
  }

  const latest = chat.currentMessages.find((m) => Number(m.messageId) === mid)
  if (latest?.noted === true || message.noted === true) {
    ElMessage.info('已保存到笔记')
    return
  }

  if (savingNoteMessageIds.value.has(mid)) return
  savingNoteMessageIds.value.add(mid)

  try {
    const res = await saveNoteFromMessage(mid, session.userId)
    const success =
      res != null && (res.noted === true || res.duplicated === true)
    if (success && res) {
      const nid =
        res.noteId != null && Number.isFinite(Number(res.noteId)) ? Number(res.noteId) : null
      updateMessageNoteState(mid, true, nid)
      const saved = chat.currentMessages.find((m) => Number(m.messageId) === mid)
      console.log('[AnswerNote] saved:', {
        messageId: saved?.messageId,
        noted: saved?.noted,
        noteId: saved?.noteId,
      })
      if (res.duplicated === true) {
        ElMessage.info('该回答已保存过笔记')
      } else {
        ElMessage.success('已保存到笔记')
      }
      refreshSidebarNotes()
    } else {
      ElMessage.error('保存笔记失败')
    }
  } catch (e) {
    console.error('[AnswerNote] error:', e)
    ElMessage.error('保存笔记失败')
  } finally {
    savingNoteMessageIds.value.delete(mid)
  }
}

function updateMessageNoteState(
  messageId: number,
  noted: boolean | number | string,
  noteId: number | null,
) {
  const convLocalId = chat.selectedConversationLocalId
  if (!convLocalId) return
  const messages = chat.messagesByConversationId[convLocalId]
  if (!messages) return
  const msg = messages.find((m) => Number(m.messageId) === Number(messageId))
  if (msg) {
    msg.noted =
      noted === true ||
      noted === 1 ||
      (typeof noted === 'string' && noted.toLowerCase() === 'true')
    msg.noteId =
      noteId != null && Number.isFinite(Number(noteId)) ? Number(noteId) : null
  }
}
</script>

<style scoped>
.chat-page {
  height: calc(100vh - 92px);
}
.wrap {
  height: 100%;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  overflow: hidden;
}
.conv {
  border-right: 1px solid #e5e7eb;
  background: #fafafa;
}
.conv-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px;
  font-weight: 700;
  border-bottom: 1px solid #e5e7eb;
}
.conv-head-title {
  flex-shrink: 0;
}
.conv-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 20px;
  color: #999;
  font-size: 13px;
}
.conv-item {
  padding: 10px 12px;
  cursor: pointer;
  color: #374151;
  border-bottom: 1px solid #f3f4f6;
}
.conv-item:hover {
  background: #f3f4f6;
}
.conv-item.active {
  background: #e5e7eb;
  font-weight: 700;
}
.conv-item.is-pinned {
  border-left: 3px solid #E6A23C;
  background: #FFF8E6;
}
.conv-item.is-pinned.active {
  background: #FFE4B5;
}
.conv-item-top {
  display: flex;
  align-items: center;
  gap: 4px;
}
.conv-item-pin {
  flex-shrink: 0;
  font-size: 12px;
}
.conv-item-title {
  font-size: 13px;
  line-height: 1.35;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.conv-item-preview {
  font-size: 11px;
  color: #6b7280;
  margin-top: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.conv-item-meta {
  margin-top: 4px;
  font-size: 11px;
  color: #6b7280;
}
.conv-item-meta-muted {
  opacity: 0.85;
}
.conv-item-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 6px;
}
.conv-item-notebooks {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 4px;
  font-size: 11px;
  color: #6b7280;
}
.conv-item-notebook-name {
  background: #f3f4f6;
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 10px;
}
.conv-item-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 4px;
}
.conv-item-time {
  font-size: 10px;
  color: #9ca3af;
}
.conv-item-note-badge {
  display: flex;
  align-items: center;
  gap: 2px;
  font-size: 10px;
  color: #10b981;
}
.center {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.mid {
  padding: 8px 12px 8px;
  background: #ffffff;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.chat-toolbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 6px 4px 10px;
  border-bottom: 1px solid #f3f4f6;
  margin-bottom: 4px;
}
.chat-toolbar-left {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}
.chat-toolbar-title {
  font-size: 15px;
  font-weight: 700;
  color: #111827;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.chat-toolbar-loading {
  flex-shrink: 0;
  color: #409eff;
}
.chat-toolbar-right {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}
.chat-scroll {
  flex: 1;
  min-height: 0;
}
.chat-scroll :deep(.el-scrollbar__wrap) {
  overflow-x: hidden;
}
.foot {
  padding: 12px;
  background: #ffffff;
}
.right {
  border-left: 1px solid #e5e7eb;
  background: #ffffff;
  padding: 10px;
}
.tag-dialog {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.tag-dialog-title {
  font-weight: 700;
  font-size: 14px;
}
.tag-dialog-color {
  display: flex;
  align-items: center;
  gap: 8px;
}
.tag-dialog-color span {
  font-size: 13px;
  color: #666;
}
.tag-dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.tag-dialog-existing {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding-top: 8px;
  border-top: 1px solid #eee;
}
.tag-dialog-existing-label {
  font-size: 12px;
  color: #999;
  width: 100%;
}
</style>
