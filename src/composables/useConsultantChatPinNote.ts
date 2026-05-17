import { ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { pinMessage, unpinMessage } from '@/api/messagePinApi'
import { saveNoteFromMessage } from '@/api/messageNoteApi'
import { useChatStore } from '@/stores/chatStore'
import { useSessionStore } from '@/stores/sessionStore'
import { usePinNoteStore } from '@/stores/pinNoteStore'
import type { AiMessage } from '@/types/ai'

/** 业务顾问工作台消息图钉 / 笔记操作（与 AiChatView 行为对齐，不改 SSE） */
export function useConsultantChatPinNote() {
  const chat = useChatStore()
  const session = useSessionStore()
  const pinNote = usePinNoteStore()

  const pinningMessageIds = ref(new Set<number>())
  const savingNoteMessageIds = ref(new Set<number>())

  watch(
    () => chat.currentConversationId,
    (cid) => {
      void pinNote.loadForConversation(cid)
    },
    { immediate: true },
  )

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

  function refreshSidebarPins() {
    const cid = chat.currentConversationId
    if (cid != null) void pinNote.fetchPins(String(cid))
  }

  function refreshSidebarNotes() {
    const cid = chat.currentConversationId
    if (cid != null) void pinNote.fetchNotes(String(cid))
  }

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

  async function handlePin(message: AiMessage) {
    if (!message || message.role !== 'assistant') return

    const mid = Number(message.messageId)
    if (!Number.isFinite(mid) || mid <= 0) {
      ElMessage.warning('消息尚未同步到服务端，无法图钉')
      return
    }

    if (pinningMessageIds.value.has(mid)) return
    pinningMessageIds.value.add(mid)

    try {
      const userId = session.userId
      const latestMessage = chat.currentMessages.find((m) => Number(m.messageId) === mid)
      const currentPinned = latestMessage?.pinned ?? message.pinned ?? false

      if (currentPinned) {
        const res = await unpinMessage(mid, userId)
        if (res.code === 0) {
          updateMessagePinState(mid, false, null)
          ElMessage.success('已取消图钉')
          refreshSidebarPins()
        } else {
          ElMessage.error('取消图钉失败')
        }
      } else {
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

  async function handleSaveNote(message: AiMessage) {
    if (!message || message.role !== 'assistant') return

    const mid = Number(message.messageId)
    if (!Number.isFinite(mid) || mid <= 0) {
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
      const success = res != null && (res.noted === true || res.duplicated === true)
      if (success && res) {
        const nid =
          res.noteId != null && Number.isFinite(Number(res.noteId)) ? Number(res.noteId) : null
        updateMessageNoteState(mid, true, nid)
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

  return {
    pinningMessageIds,
    savingNoteMessageIds,
    handlePin,
    handleSaveNote,
  }
}
