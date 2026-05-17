import { defineStore } from 'pinia'
import { ElMessage } from 'element-plus'
import { useSessionStore } from '@/stores/sessionStore'
import { useChatStore } from '@/stores/chatStore'
import * as api from '@/api/pinNoteApi'
import type { Pin, WorkNote, SourceSnapshot, CreateNoteRequest } from '@/types/pinNote'
import type { AiMessage } from '@/types/ai'

function pinStillValid(p: Pin, messages: AiMessage[]): boolean {
  const mid = p.sourceSnapshot?.messageId
  if (mid == null || mid === '') return true
  const m = messages.find((x) => String(x.messageId ?? '') === String(mid))
  if (!m) return false
  return (
    m.role === 'assistant' &&
    Boolean(m.pinned) &&
    Number(m.pinId) === p.id
  )
}

function noteStillValid(n: WorkNote, messages: AiMessage[]): boolean {
  const mid = n.primarySource?.messageId
  if (mid == null || mid === '') return true
  const m = messages.find((x) => String(x.messageId ?? '') === String(mid))
  if (!m) return false
  return (
    m.role === 'assistant' &&
    Boolean(m.noted) &&
    Number(m.noteId) === n.id
  )
}

function buildSyntheticPin(m: AiMessage, conversationId: string, userIdStr: string): Pin | null {
  if (m.role !== 'assistant' || !m.pinned || m.pinId == null) return null
  const pid = Number(m.pinId)
  if (!Number.isFinite(pid)) return null
  const createdAt = m.createdAt ?? new Date().toISOString()
  const content = typeof m.content === 'string' ? m.content : ''
  const title =
    content.replace(/\s+/g, ' ').trim().slice(0, 48) || `图钉 #${pid}`
  const mid = m.messageId != null ? String(m.messageId) : ''
  return {
    id: pid,
    userId: userIdStr,
    title,
    createdAt,
    isActive: true,
    sourceSnapshot: {
      sourceType: 'MESSAGE',
      conversationId,
      messageId: mid,
      sourceTitle: '回答',
      sourceTextSnapshot: content,
      sourceAnswerPreview: content.slice(0, 280),
      sourceCreatedAt: createdAt,
      sourceRole: 'assistant',
      ...(m.runId != null ? { runId: String(m.runId) } : {}),
    },
  }
}

function buildSyntheticNote(m: AiMessage, conversationId: string, userIdStr: string): WorkNote | null {
  if (m.role !== 'assistant' || !m.noted || m.noteId == null) return null
  const nid = Number(m.noteId)
  if (!Number.isFinite(nid)) return null
  const createdAt = m.createdAt ?? new Date().toISOString()
  const content = typeof m.content === 'string' ? m.content : ''
  const title =
    content.split('\n')[0]?.trim().slice(0, 60) || `笔记 #${nid}`
  const mid = m.messageId != null ? String(m.messageId) : ''
  return {
    id: nid,
    userId: userIdStr,
    title,
    content,
    createdAt,
    updatedAt: m.updatedAt ?? createdAt,
    isDeleted: false,
    primarySource: {
      sourceType: 'MESSAGE',
      conversationId,
      messageId: mid,
      sourceTitle: '回答',
      sourceTextSnapshot: content,
      sourceAnswerPreview: content.slice(0, 280),
      sourceCreatedAt: createdAt,
      sourceRole: 'assistant',
      ...(m.runId != null ? { runId: String(m.runId) } : {}),
    },
  }
}

export const usePinNoteStore = defineStore('pinNote', {
  state: () => ({
    /** 当前会话的图钉列表 */
    pins: [] as Pin[],
    /** 当前会话的笔记列表 */
    notes: [] as WorkNote[],
    /** 当前选中的笔记详情 */
    currentNote: null as WorkNote | null,
    /** 当前选中的图钉详情 */
    currentPin: null as Pin | null,
    /** 加载状态 */
    loading: {
      pins: false,
      notes: false,
      noteDetail: false,
      pinDetail: false,
    },
  }),

  getters: {
    /** 当前会话的有效图钉（未删除） */
    activePins(state): Pin[] {
      return state.pins.filter((p) => p.isActive !== false)
    },
    /** 当前会话的有效笔记（未删除） */
    activeNotes(state): WorkNote[] {
      return state.notes.filter((n) => !n.isDeleted)
    },
    userId(): string {
      return String(useSessionStore().userId)
    },
  },

  actions: {
    /**
     * 用当前聊天区的 assistant 消息（GET /messages 的 pinned/noted/pinId/noteId）补全侧栏列表。
     * 在列表接口 404/空 时仍能与气泡态一致；并与接口返回结果按 id 去重合并。
     */
    mergeFromChatMessages(messages: AiMessage[], serverConversationId: number) {
      const chat = useChatStore()
      if (chat.currentConversationId !== serverConversationId) return
      if (chat.messagesLoading) return

      const uid = String(useSessionStore().userId)
      const conv = String(serverConversationId)

      const syntheticPins: Pin[] = []
      const syntheticNotes: WorkNote[] = []
      for (const m of messages) {
        const p = buildSyntheticPin(m, conv, uid)
        if (p) syntheticPins.push(p)
        const n = buildSyntheticNote(m, conv, uid)
        if (n) syntheticNotes.push(n)
      }

      const pinById = new Map<number, Pin>()
      for (const p of this.pins) {
        if (pinStillValid(p, messages)) pinById.set(p.id, p)
      }
      for (const p of syntheticPins) {
        if (!pinById.has(p.id)) pinById.set(p.id, p)
      }
      this.pins = Array.from(pinById.values())

      const noteById = new Map<number, WorkNote>()
      for (const n of this.notes) {
        if (noteStillValid(n, messages)) noteById.set(n.id, n)
      }
      for (const n of syntheticNotes) {
        if (!noteById.has(n.id)) noteById.set(n.id, n)
      }
      this.notes = Array.from(noteById.values())
    },

    /** 加载当前会话的图钉和笔记 */
    async loadForConversation(conversationId: string | number | null) {
      if (!conversationId) {
        this.pins = []
        this.notes = []
        return
      }
      this.pins = []
      this.notes = []
      const cid = String(conversationId)
      const n = Number(conversationId)
      await Promise.all([this.fetchPins(cid), this.fetchNotes(cid)])
      const chat = useChatStore()
      if (Number.isFinite(n) && chat.currentConversationId === n && !chat.messagesLoading) {
        this.mergeFromChatMessages(chat.currentMessages, n)
      }
    },

    /** 获取图钉列表（本会话 message-level pins，非 conversation.pinned） */
    async fetchPins(conversationId: string) {
      const cid = Number(conversationId)
      if (!Number.isFinite(cid)) {
        this.pins = []
        return
      }
      this.loading.pins = true
      try {
        const uid = useSessionStore().userId
        const data = await api.listConversationPins(cid, uid)
        this.pins = Array.isArray(data) ? data : []
      } catch (e) {
        console.error('[PinNote] fetchPins error', e)
        this.pins = []
      } finally {
        this.loading.pins = false
        const chat = useChatStore()
        if (chat.currentConversationId === cid && !chat.messagesLoading) {
          this.mergeFromChatMessages(chat.currentMessages, cid)
        }
      }
    },

    /** 获取笔记列表（本会话 message-level notes，非 conversation.noteSummary） */
    async fetchNotes(conversationId: string) {
      const cid = Number(conversationId)
      if (!Number.isFinite(cid)) {
        this.notes = []
        return
      }
      this.loading.notes = true
      try {
        const uid = useSessionStore().userId
        const data = await api.listConversationNotes(cid, uid)
        this.notes = Array.isArray(data) ? data : []
      } catch (e) {
        console.error('[PinNote] fetchNotes error', e)
        this.notes = []
      } finally {
        this.loading.notes = false
        const chat = useChatStore()
        if (chat.currentConversationId === cid && !chat.messagesLoading) {
          this.mergeFromChatMessages(chat.currentMessages, cid)
        }
      }
    },

    /** 创建图钉 */
    async createPin(conversationId: string, title: string, sourceSnapshot: SourceSnapshot) {
      try {
        const requestData = {
          userId: this.userId,
          conversationId,
          title,
          sourceSnapshot,
        }
        console.log('[PinNote] createPin request:', JSON.stringify(requestData, null, 2))
        const pin = await api.createPin(requestData)
        if (!Array.isArray(this.pins)) this.pins = []
        this.pins.unshift(pin)
        ElMessage.success('已添加图钉')
        return pin
      } catch (e) {
        console.error('[PinNote] createPin error', e)
        ElMessage.error('添加图钉失败')
        throw e
      }
    },

    /** 删除图钉 */
    async removePin(pinId: number) {
      try {
        await api.deletePin(pinId, this.userId)
        if (Array.isArray(this.pins)) {
          const pin = this.pins.find((p) => p.id === pinId)
          if (pin) pin.isActive = false
        }
        ElMessage.success('已删除图钉')
      } catch (e) {
        console.error('[PinNote] removePin error', e)
        ElMessage.error('删除图钉失败')
        throw e
      }
    },

    /** 获取图钉详情 */
    async fetchPinDetail(pinId: number) {
      this.loading.pinDetail = true
      this.currentPin = null
      try {
        this.currentPin = await api.getPin(pinId, this.userId)
        return this.currentPin
      } catch (e) {
        console.error('[PinNote] fetchPinDetail error', e)
        ElMessage.error('加载图钉详情失败')
        throw e
      } finally {
        this.loading.pinDetail = false
      }
    },

    /** 图钉升级为笔记 */
    async promotePinToNote(pinId: number) {
      try {
        const note = await api.promotePinToNote(pinId)
        if (!Array.isArray(this.notes)) this.notes = []
        this.notes.unshift(note)
        // 标记原图钉为已升级
        if (Array.isArray(this.pins)) {
          const pin = this.pins.find((p) => p.id === pinId)
          if (pin) pin.isActive = false
        }
        ElMessage.success('已升级为笔记')
        return note
      } catch (e) {
        console.error('[PinNote] promotePinToNote error', e)
        ElMessage.error('升级失败')
        throw e
      }
    },

    /** 创建笔记 */
    async createNote(_conversationId: string, title: string, content: string, primarySource?: SourceSnapshot, fromPinId?: number) {
      try {
        const data: CreateNoteRequest = {
          userId: this.userId,
          title,
          content,
          primarySource,
          fromPinId,
        }
        const note = await api.createNote(data)
        if (!Array.isArray(this.notes)) this.notes = []
        this.notes.unshift(note)
        ElMessage.success('笔记已保存')
        return note
      } catch (e) {
        console.error('[PinNote] createNote error', e)
        ElMessage.error('保存笔记失败')
        throw e
      }
    },

    /** 获取笔记详情 */
    async fetchNoteDetail(noteId: number) {
      this.loading.noteDetail = true
      this.currentNote = null
      try {
        this.currentNote = await api.getNote(noteId, this.userId)
        return this.currentNote
      } catch (e) {
        console.error('[PinNote] fetchNoteDetail error', e)
        ElMessage.error('加载笔记详情失败')
        throw e
      } finally {
        this.loading.noteDetail = false
      }
    },

    /** 更新笔记 */
    async updateNote(noteId: number, title: string, content: string) {
      try {
        const updated = await api.updateNote(noteId, this.userId, { title, content })
        if (Array.isArray(this.notes)) {
          const idx = this.notes.findIndex((n) => n.id === noteId)
          if (idx !== -1) this.notes[idx] = updated
        }
        if (this.currentNote?.id === noteId) this.currentNote = updated
        ElMessage.success('笔记已更新')
        return updated
      } catch (e) {
        console.error('[PinNote] updateNote error', e)
        ElMessage.error('更新笔记失败')
        throw e
      }
    },

    /** 删除笔记 */
    async removeNote(noteId: number) {
      try {
        await api.deleteNote(noteId, this.userId)
        if (Array.isArray(this.notes)) {
          const note = this.notes.find((n) => n.id === noteId)
          if (note) note.isDeleted = true
        }
        if (this.currentNote?.id === noteId) this.currentNote = null
        ElMessage.success('笔记已删除')
      } catch (e) {
        console.error('[PinNote] removeNote error', e)
        ElMessage.error('删除笔记失败')
        throw e
      }
    },

    /** 清空选中状态 */
    clearSelection() {
      this.currentNote = null
      this.currentPin = null
    },
  },
})
