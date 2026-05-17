import { defineStore } from 'pinia'
import axios from 'axios'
import type { AiMessage, AiWorkspaceMode } from '@/types/ai'
import type { AgentStepEvent } from '@/types/agent'
import { useMock } from '@/api/config'
import {
  createAiRun,
  stopAiRun,
  getAiRunDetail,
  listConversations,
  getConversationMessages,
  toggleConversationPin,
  addConversationTag,
  addConversationNotebook,
  type TagInfo,
} from '@/api/conversationSessionsApi'
import { buildAiRunDebugFields, buildHarnessContextNotes } from '@/utils/aiRunDebug'
import { connectAiSse } from '@/utils/sse'
import { useSessionStore } from '@/stores/sessionStore'
import { ElMessage } from 'element-plus'

let msgId = 0

const WELCOME_TEXT =
  '你好，我是餐饮集团 AI 经营顾问。你可以直接描述问题，或从左侧模块进入专项能力。'

function nextMessageId(): number {
  msgId += 1
  return msgId
}

function makeWelcomeAssistant(): AiMessage {
  return {
    id: nextMessageId(),
    localId: crypto.randomUUID(),
    role: 'assistant',
    content: WELCOME_TEXT,
    createdAt: new Date().toISOString(),
  }
}

/**
 * 从 GET /messages 单条 payload 解析「本条消息是否已保存笔记」（message 级，与 conversation.noteSummary 无关）
 */
function mapMessageNoteFields(msg: unknown): { noted: boolean; noteId: number | null } {
  const r = msg as Record<string, unknown>
  const n = r?.noted ?? r?.isNoted
  // Boolean(raw.noted) + 常见 JSON 变体（1 / "1" / "true"）
  const noted = Boolean(
    n === true || n === 1 || n === '1' || String(n).toLowerCase() === 'true',
  )
  const rawNoteId = r?.noteId ?? r?.note_id
  let noteId: number | null = null
  if (rawNoteId != null && rawNoteId !== '') {
    const num = Number(rawNoteId)
    noteId = Number.isFinite(num) ? num : null
  }
  return { noted, noteId }
}

/**
 * 前端会话列表项：兼容服务端数据 (server) 和本地新建数据 (local)
 * - server 模式：来自 GET /ai/conversations，conversationId 由服务端分配
 * - local 模式：本地新建会话，serverConversationId 为 null，发送消息后从 Run 响应回填
 */
export type ChatConversationListItem = {
  /** 前端列表主键（非后端 conversationId） */
  localId: string
  /** gb_ai_conversation_id：首轮为 null，仅允许由 POST /ai/runs 响应写入 */
  serverConversationId: number | null
  title: string
  updatedAt: string
  /** 业务顾问工作台专用线程：在 AI 对话侧栏中隐藏 */
  consultantAdvisorId?: string
  /** 是否置顶 */
  pinned?: boolean
  /** 标签列表 */
  tags?: TagInfo[]
  /** 笔记本列表 */
  notebooks?: Array<{ notebookId: number; name: string }>
  /** 是否有笔记摘要 */
  hasNoteSummary?: boolean
  /** 消息预览 */
  previewText?: string
  /** 是否为本地新建会话（未同步到服务端） */
  isLocal?: boolean
}

function createEmptyConversation(title = '新会话'): {
  item: ChatConversationListItem
  messages: AiMessage[]
} {
  const localId = crypto.randomUUID()
  const now = new Date().toISOString()
  return {
    item: { localId, serverConversationId: null, title, updatedAt: now, isLocal: true },
    messages: [makeWelcomeAssistant()],
  }
}

function isConsultantThreadListItem(c: ChatConversationListItem): boolean {
  return typeof c.localId === 'string' && c.localId.startsWith('consultant_')
}

export const useChatStore = defineStore('chat', {
  state: () => {
    const { item, messages } = createEmptyConversation()
    return {
      sidebarCollapsed: false,
      workspaceMode: 'AUTO_SCAN' as AiWorkspaceMode,

      // 会话列表
      conversationList: [item] as ChatConversationListItem[],
      selectedConversationLocalId: item.localId,
      messagesByConversationId: { [item.localId]: messages } as Record<string, AiMessage[]>,

      // 加载状态
      conversationLoading: false,
      messagesLoading: false,

      // SSE 相关
      steps: [] as AgentStepEvent[],
      streamingAssistantId: null as number | null,
      streamingText: '',
      activeSseClose: null as null | (() => void),
      currentRunId: null as number | null,
      previousRunId: null as number | null,
      /** POST /ai/runs + SSE 占位：避免重复发送 */
      runLoading: false,
    }
  },
  getters: {
    /**
     * 当前选中会话在服务端的 conversationId；为 null 表示尚未有后端会话（首轮请求体不传 conversationId）。
     */
    currentConversationId(state): number | null {
      const row = state.conversationList.find((x) => x.localId === state.selectedConversationLocalId)
      return row?.serverConversationId ?? null
    },
    selectedConversation(state): ChatConversationListItem | null {
      return state.conversationList.find((x) => x.localId === state.selectedConversationLocalId) ?? null
    },
    currentMessages(state): AiMessage[] {
      const lid = state.selectedConversationLocalId
      if (!lid) return []
      return state.messagesByConversationId[lid] ?? []
    },
  },
  actions: {
    /** ========== SSE 重连相关 ========== */

    /** 保存 pending runId 到 localStorage */
    savePendingRun(conversationId: number, runId: number) {
      try {
        localStorage.setItem(`pendingRun_${conversationId}`, String(runId))
        console.log('[AI SSE] saved pending runId', { conversationId, runId })
      } catch (e) {
        console.warn('[AI SSE] failed to save pending runId', e)
      }
    },

    /** 清除 pending runId */
    clearPendingRun(conversationId: number) {
      try {
        localStorage.removeItem(`pendingRun_${conversationId}`)
      } catch (e) {
        console.warn('[AI SSE] failed to clear pending runId', e)
      }
    },

    /** 获取 pending runId */
    getPendingRunId(conversationId: number): number | null {
      try {
        const val = localStorage.getItem(`pendingRun_${conversationId}`)
        return val ? Number(val) : null
      } catch (e) {
        console.warn('[AI SSE] failed to get pending runId', e)
        return null
      }
    },

    /** 检查并恢复 pending run */
    async checkAndRecoverPendingRun(conversationId: number) {
      const pendingRunId = this.getPendingRunId(conversationId)
      if (!pendingRunId) return

      console.log('[AI SSE] found pending runId, checking status...', { conversationId, pendingRunId })

      try {
        const detail = await getAiRunDetail(pendingRunId)
        // 尝试从响应中获取 status
        const raw = detail.raw as Record<string, unknown>
        const status = (raw?.status as string)?.toUpperCase() || ''

        if (status === 'COMPLETED' || status === 'DONE') {
          // 防重复：检查消息列表是否已有同 runId 的 assistant message
          const msgs = this.currentMessages
          const existingMsg = msgs.find((m) => m.runId === pendingRunId && m.role === 'assistant')
          if (existingMsg) {
            console.log('[AI SSE] pending run already has message, skipping duplicate', pendingRunId)
          } else {
            console.log('[AI SSE] pending run COMPLETED, content should be via SSE already', pendingRunId)
          }
          this.clearPendingRun(conversationId)
        } else if (status === 'RUNNING' || status === 'PENDING') {
          // 防多连接：检查是否已连接到此 runId
          if (this.currentRunId === pendingRunId && this.activeSseClose) {
            console.log('[AI SSE] already connected to this runId, skip', pendingRunId)
            this.clearPendingRun(conversationId)
            return
          }
          // Run 仍在运行，重新订阅 SSE
          console.log('[AI SSE] pending run still RUNNING, reconnecting SSE', pendingRunId)
          this.currentRunId = pendingRunId
          this.reconnectSse(pendingRunId, conversationId)
        } else {
          // 未知状态，清理并展示已有内容
          console.log('[AI SSE] pending run status unknown, clearing', status)
          this.clearPendingRun(conversationId)
        }
      } catch (e) {
        console.error('[AI SSE] failed to check pending run', e)
        // 可能是 run 不存在或已过期，清理
        this.clearPendingRun(conversationId)
      }
    },

    /** 重新订阅 SSE（仅允许同一 conversationId 内不重复连接） */
    reconnectSse(runId: number, conversationId: number) {
      // 防多连接：同一 runId 不允许同时多个 EventSource
      if (this.currentRunId === runId && this.activeSseClose) {
        console.log('[AI SSE] already connected to runId, skip reconnect', runId)
        return
      }

      const targetLocalKey = this.selectedConversationLocalId
      const readMsgs = (): AiMessage[] => this.messagesByConversationId[targetLocalKey] ?? []

      // 找到该 run 对应的 assistant 消息
      const msgs = readMsgs()
      const assistantMsg = msgs.find((m) => m.runId === runId && m.role === 'assistant')
      if (assistantMsg) {
        this.streamingAssistantId = assistantMsg.id
        this.streamingText = assistantMsg.content || ''
      }

      // 关闭旧连接（如果存在）
      if (this.activeSseClose) {
        console.log('[AI SSE] closing existing SSE before reconnect')
        this.activeSseClose()
      }

      const { close } = connectAiSse(runId, {
        onStep: (ev) => this.pushStep(ev),
        onDelta: (d) => {
          this.streamingText += d
          const bucket = readMsgs()
          const m = bucket.find((x) => x.id === this.streamingAssistantId)
          if (m) m.content = this.streamingText
        },
        onAttachment: (att) => {
          const bucket = readMsgs()
          const m = bucket.find((x) => x.id === this.streamingAssistantId)
          if (!m) return
          if (!m.attachments) m.attachments = []
          m.attachments.push(att)
        },
        onCostDiagnosis: (cd) => {
          const bucket = readMsgs()
          const m = bucket.find((x) => x.id === this.streamingAssistantId)
          if (m) m.costDiagnosis = cd
        },
        onPermissionDenied: (pd) => {
          const bucket = readMsgs()
          const m = bucket.find((x) => x.id === this.streamingAssistantId)
          if (!m) return
          m.permissionDenied = pd
          m.costDiagnosis = undefined
        },
        onResolvedQueryContextSummary: (patch) => {
          const bucket = readMsgs()
          const m = bucket.find((x) => x.id === this.streamingAssistantId)
          if (!m) return
          const prev = m.sseResolvedQueryContextSummary ?? {}
          m.sseResolvedQueryContextSummary = { ...prev, ...patch }
          const fields = buildAiRunDebugFields(
            null,
            { runId: m.runId, conversationId: m.runConversationId },
            m.sseResolvedQueryContextSummary,
          )
          m.runDebug = fields
          m.runDebugFields = fields
        },
        onFinished: () => {
          this.runLoading = false
          const r = this.conversationList.find((c) => c.localId === targetLocalKey)
          if (r) r.updatedAt = new Date().toISOString()

          const aid = this.streamingAssistantId
          const rid = runId
          if (aid) {
            const m0 = readMsgs().find((x) => x.id === aid)
            if (m0) {
              m0.runDebugLoading = true
              void getAiRunDetail(rid)
                .then((detail) => {
                  const m = readMsgs().find((x) => x.id === aid)
                  if (!m) return
                  m.runDebugRaw = detail.raw
                  const fields = buildAiRunDebugFields(detail.payload, {
                    runId: m.runId,
                    conversationId: m.runConversationId,
                  }, m.sseResolvedQueryContextSummary)
                  m.runDebug = fields
                  m.runDebugFields = fields
                  m.runDebugHttpStatus = detail.httpStatus
                  m.runDebugHarnessNotes = buildHarnessContextNotes(
                    detail.httpStatus,
                    detail.raw,
                    detail.payload,
                  )
                  m.runDebugError = undefined
                })
                .catch((e) => {
                  const m = readMsgs().find((x) => x.id === aid)
                  if (!m) return
                  const status = axios.isAxiosError(e) ? e.response?.status : undefined
                  m.runDebugHttpStatus = status
                  m.runDebugHarnessNotes = undefined
                  let msg = e instanceof Error ? e.message : String(e)
                  if (status === 404) msg = 'GET 404：可能后端重启或请求打到不同实例'
                  else if (typeof status === 'number') msg = `GET HTTP ${status}：${msg}`
                  m.runDebugError = msg
                })
                .finally(() => {
                  const m = readMsgs().find((x) => x.id === aid)
                  if (m) m.runDebugLoading = false
                })
            }
          }

          this.clearPendingRun(conversationId)
          this.closeSseLocal('sse:run_finished')
        },
        onError: () => {
          this.runLoading = false
          // error 也清理 pendingRun
          this.clearPendingRun(conversationId)
          this.closeSseLocal('sse:handler_error')
          const bucket = readMsgs()
          const m = bucket.find((x) => x.id === this.streamingAssistantId)
          if (m && !m.content) m.content = '（生成中断或出错，请稍后重试。）'
        },
      })
      this.activeSseClose = close
    },

    /** ========== 历史会话列表 ========== */

    /** 从服务端加载历史会话列表 */
    async fetchConversationList() {
      const session = useSessionStore()
      this.conversationLoading = true
      try {
        const res = await listConversations(session.userId, 1, 20)
        const items = res.items ?? []
        const total = res.total ?? 0
        
        // 打印原始数据中的 pinned 状态
        console.log('[Chat] fetchConversationList raw items:', items.map(i => ({
          conversationId: i.conversationId,
          title: i.title,
          pinned: i.pinned,
        })))
        
        // 将服务端数据映射到前端格式
        const serverItems: ChatConversationListItem[] = items.map((item) => ({
          localId: `server_${item.conversationId}`,
          serverConversationId: item.conversationId,
          title: item.title,
          updatedAt: item.updatedAt,
          pinned: item.pinned,
          tags: item.tags,
          notebooks: item.notebooks,
          hasNoteSummary: item.noteSummary?.hasSummary ?? false,
          previewText: item.previewText ?? undefined,
          isLocal: false,
        }))
        
        // 打印映射后的数据
        console.log('[Chat] fetchConversationList mapped serverItems:', serverItems.map(s => ({
          localId: s.localId,
          serverConversationId: s.serverConversationId,
          pinned: s.pinned,
        })))
        
        // 合并：保留本地会话 + 添加服务端会话（去重）
        // 注意：服务端返回的数据优先级更高，更新已有项的 pinned 等字段
        /** 保留：显式本地新建 + 顾问线程（避免因 isLocal 未打上而被合并逻辑丢掉，导致选不中会话、消息「消失」） */
        const localItems = this.conversationList.filter(
          (c) => c.isLocal === true || isConsultantThreadListItem(c),
        )

        // 更新已存在的服务端会话项（保留本地创建的，如消息列表）
        for (const serverItem of serverItems) {
          const existing = this.conversationList.find(c => c.localId === serverItem.localId)
          if (existing) {
            // 更新已有项的字段
            existing.pinned = serverItem.pinned
            existing.title = serverItem.title
            existing.updatedAt = serverItem.updatedAt
            existing.tags = serverItem.tags
            existing.notebooks = serverItem.notebooks
            existing.hasNoteSummary = serverItem.hasNoteSummary
            existing.previewText = serverItem.previewText
          }
        }
        
        // 添加服务端列表中没有的新项
        const newServerItems = serverItems.filter(s => 
          !this.conversationList.some(c => c.serverConversationId === s.serverConversationId)
        )
        
        // 置顶的放前面
        const pinnedItems = serverItems.filter((c) => c.pinned)
        const unpinnedItems = serverItems.filter((c) => !c.pinned)
        
        // 合并：本地会话 + 置顶 + 未置顶
        this.conversationList = [...localItems, ...pinnedItems, ...unpinnedItems, ...newServerItems]
        
        // 去重：移除重复项
        const seen = new Set<string>()
        this.conversationList = this.conversationList.filter(item => {
          if (seen.has(item.localId)) return false
          seen.add(item.localId)
          return true
        })
        
        console.log('[Chat] loaded conversation list', { 
          total, 
          count: items.length,
          finalList: this.conversationList.map(c => ({ localId: c.localId, pinned: c.pinned }))
        })
      } catch (e) {
        console.error('[Chat] failed to fetch conversation list', e)
        ElMessage.error('加载历史会话失败')
      } finally {
        this.conversationLoading = false
      }
    },

    /** 切换到服务端会话并加载消息 */
    async selectServerConversation(serverConversationId: number) {
      const session = useSessionStore()
      this.messagesLoading = true
      this.closeSseLocal('select_server_conversation')

      // 查找或创建对应的本地项
      let localItem = this.conversationList.find(
        (c) => c.serverConversationId === serverConversationId
      )

      if (!localItem) {
        // 从未加载过，创建本地项
        localItem = {
          localId: `server_${serverConversationId}`,
          serverConversationId,
          title: '加载中...',
          updatedAt: new Date().toISOString(),
          isLocal: false,
          pinned: false,  // 确保有 pinned 字段
        }
        this.conversationList.push(localItem)
      }

      // 切换选中
      this.selectedConversationLocalId = localItem.localId

      try {
        const res = await getConversationMessages(serverConversationId, session.userId)
        const messages = res.messages ?? []

        console.log('[Chat] fetched messages raw:', JSON.stringify(messages, null, 2))

        // 转换消息：确保每个消息有唯一的 id，并根据 status 决定是否显示调试面板
        const mappedMessages: AiMessage[] = messages.map((msg) => {
          // 确保 id 存在（优先使用 messageId，兼容 id）
          const rawMid = msg.messageId != null ? Number(msg.messageId) : NaN
          const serverMessageId = Number.isFinite(rawMid) ? rawMid : undefined
          const rawId = msg.id != null ? Number(msg.id) : NaN
          const id =
            serverMessageId ?? (Number.isFinite(rawId) ? rawId : undefined) ?? nextMessageId()
          // runId 转为 number 类型
          const runId = typeof msg.runId === 'string' ? parseInt(msg.runId, 10) : msg.runId

          const { noted: msgNoted, noteId: msgNoteId } = mapMessageNoteFields(msg)

          return {
            ...msg,
            id,
            messageId: serverMessageId, // Answer Pin 仅使用此字段调接口
            pinned: msg.pinned ?? false,        // 默认 false
            pinId: msg.pinId ?? null,           // 默认 null
            noted: msgNoted,
            noteId: msgNoteId,
            runId: isNaN(runId as number) ? undefined : runId,
            // 调试面板：只对已完成的 assistant 消息显示
            runDebugLoading: msg.role === 'assistant' && msg.status !== 'completed' ? false : undefined,
          } as AiMessage
        })

        // 如果消息为空，显示空状态提示
        if (mappedMessages.length === 0) {
          mappedMessages.push({
            id: nextMessageId(),
            localId: crypto.randomUUID(),
            role: 'assistant',
            content: '该会话暂无历史消息',
            createdAt: new Date().toISOString(),
          })
        }

        // 保存消息
        this.messagesByConversationId[localItem.localId] = mappedMessages

        console.log(
          '[Messages note state]',
          mappedMessages.map((m) => ({
            messageId: m.messageId,
            role: m.role,
            noted: m.noted,
            noteId: m.noteId,
            content: m.content?.slice?.(0, 20),
          })),
        )

        console.log('[Chat] loaded messages', {
          conversationId: serverConversationId,
          messageCount: mappedMessages.length,
        })

        // 检查是否有 pending run 需要恢复
        await this.checkAndRecoverPendingRun(serverConversationId)
      } catch (e) {
        console.error('[Chat] failed to fetch messages', e)
        // 即使失败也显示欢迎语
        const msgs = this.messagesByConversationId[localItem.localId]
        if (!msgs || msgs.length === 0) {
          this.messagesByConversationId[localItem.localId] = [makeWelcomeAssistant()]
        }
        ElMessage.error('加载会话消息失败')
      } finally {
        this.messagesLoading = false
      }
    },

    /** ========== 会话置顶/标签 ========== */

    /** 切换会话置顶状态 */
    async togglePin() {
      const targetLocalId = this.selectedConversationLocalId
      const row = this.conversationList.find((c) => c.localId === targetLocalId)
      if (!row?.serverConversationId) {
        ElMessage.warning('请先发送消息建立会话')
        return
      }
      const session = useSessionStore()
      const newPinned = !row.pinned
      console.log('[Chat] togglePin called', { 
        conversationId: row.serverConversationId, 
        currentPinned: row.pinned, 
        newPinned,
        localId: targetLocalId 
      })
      try {
        const result = await toggleConversationPin(row.serverConversationId, session.userId, newPinned)
        console.log('[Chat] togglePin result', result)
        // 直接修改 conversationList 中的 item，确保响应式更新
        const item = this.conversationList.find((c) => c.localId === targetLocalId)
        if (item) {
          item.pinned = result.pinned
        }
        // 根据置顶状态重新排序
        this.sortConversationList()
        ElMessage.success(result.pinned ? '已置顶会话' : '已取消置顶')
      } catch (e) {
        console.error('[Chat] togglePin error', e)
        ElMessage.error('置顶操作失败')
      }
    },

    /** 添加会话标签 */
    async addTag(tagName: string, tagColor: string) {
      const targetLocalId = this.selectedConversationLocalId
      const row = this.conversationList.find((c) => c.localId === targetLocalId)
      if (!row?.serverConversationId) {
        ElMessage.warning('请先发送消息建立会话')
        return
      }
      const session = useSessionStore()
      try {
        const result = await addConversationTag(
          row.serverConversationId,
          session.userId,
          tagName,
          tagColor
        )
        // 再次从 conversationList 获取引用确保响应式
        const item = this.conversationList.find((c) => c.localId === targetLocalId)
        if (item) {
          if (!item.tags) item.tags = []
          // 检查是否已存在同名标签（按 duplicated 状态处理）
          if (!result.duplicated) {
            item.tags.push({ tagId: result.tagId, name: tagName, color: tagColor })
            ElMessage.success('已添加标签')
          } else {
            ElMessage.info('该标签已存在')
          }
        }
      } catch (e) {
        console.error('[Chat] addTag error', e)
        ElMessage.error('添加标签失败')
      }
    },

    /** 添加会话笔记本 */
    async addNotebook(notebookName: string) {
      const targetLocalId = this.selectedConversationLocalId
      const row = this.conversationList.find((c) => c.localId === targetLocalId)
      if (!row?.serverConversationId) {
        ElMessage.warning('请先发送消息建立会话')
        return
      }
      const session = useSessionStore()
      try {
        const result = await addConversationNotebook(
          row.serverConversationId,
          session.userId,
          notebookName
        )
        // 再次从 conversationList 获取引用确保响应式
        const item = this.conversationList.find((c) => c.localId === targetLocalId)
        if (item) {
          if (!item.notebooks) item.notebooks = []
          // 检查是否已存在同名笔记本
          if (!result.duplicated) {
            item.notebooks.push({ notebookId: result.notebookId, name: notebookName })
            ElMessage.success('已加入笔记本')
          } else {
            ElMessage.info('已加入该笔记本')
          }
        }
      } catch (e) {
        console.error('[Chat] addNotebook error', e)
        ElMessage.error('添加笔记本失败')
      }
    },

    /** 根据置顶状态排序会话列表 */
    sortConversationList() {
      const pinned = this.conversationList.filter((c) => c.pinned)
      const unpinned = this.conversationList.filter((c) => !c.pinned)
      this.conversationList = [...pinned, ...unpinned]
    },

    setWorkspaceMode(mode: AiWorkspaceMode) {
      this.workspaceMode = mode
    },
    clearSteps() {
      this.steps = []
    },
    pushStep(step: AgentStepEvent) {
      this.steps.push(step)
    },
    createNewConversation() {
      this.closeSseLocal('new_conversation')
      const { item, messages } = createEmptyConversation()
      this.conversationList.unshift(item)
      this.messagesByConversationId[item.localId] = messages
      this.selectedConversationLocalId = item.localId
    },

    /**
     * 业务顾问工作台：每位顾问一条本地会话线程（与全局 AI 对话列表隔离展示）。
     * 复用现有 sendUserMessage / SSE 链路，不另写一套请求逻辑。
     */
    /** 业务顾问线程：不写默认欢迎气泡；`_welcomeText` 保留兼容旧调用，已不再使用 */
    ensureConsultantThread(advisorId: string, title: string, _welcomeText?: string): string {
      const localId = `consultant_${advisorId}`
      const existing = this.conversationList.find((c) => c.localId === localId)
      if (existing) {
        existing.title = title
        existing.consultantAdvisorId = advisorId
        existing.isLocal = true
        if (!this.messagesByConversationId[localId]?.length) {
          this.messagesByConversationId[localId] = []
        }
        return localId
      }
      const now = new Date().toISOString()
      const item: ChatConversationListItem = {
        localId,
        serverConversationId: null,
        title,
        updatedAt: now,
        isLocal: true,
        consultantAdvisorId: advisorId,
      }
      this.conversationList.unshift(item)
      this.messagesByConversationId[localId] = []
      return localId
    },

    async activateConsultantAdvisor(advisorId: string, titleFallback?: string) {
      const localId = `consultant_${advisorId}`
      if (!this.conversationList.some((c) => c.localId === localId)) {
        const t = titleFallback?.trim().length ? titleFallback!.trim() : `顾问 ${advisorId}`
        this.ensureConsultantThread(advisorId, t)
      }
      if (!this.conversationList.some((c) => c.localId === localId)) return
      await this.selectConversationByLocalId(localId)
    },
    /** 切换到本地某一会话线程；消息立即从内存恢复，并检查 pending run */
    async selectConversationByLocalId(localId: string) {
      if (!this.conversationList.some((c) => c.localId === localId)) return
      this.closeSseLocal('conversation_switch')
      this.selectedConversationLocalId = localId

      // 检查是否有 pending run 需要恢复
      const row = this.conversationList.find((c) => c.localId === localId)
      if (row?.serverConversationId) {
        await this.checkAndRecoverPendingRun(row.serverConversationId)
      }
    },
    closeSseLocal(reason: string) {
      const detachedRunId = this.currentRunId
      if (detachedRunId != null) this.previousRunId = detachedRunId
      if (reason !== 'sse:run_finished') {
        console.log('[AI SSE] close local (no backend stop)', { reason, detachedRunId })
      }
      this.activeSseClose?.()
      this.activeSseClose = null
      this.currentRunId = null
      this.streamingAssistantId = null
      this.streamingText = ''
      this.runLoading = false
    },
    async stopGeneratingByUser() {
      const runId = this.currentRunId
      const previousRunId = this.previousRunId
      console.log('[AI STOP] call stop', {
        reason: 'user_click_stop',
        runId,
        previousRunId,
      })
      if (runId != null && !useMock) {
        await stopAiRun(runId).catch(() => {})
      }
      // 用户取消也需要清理 pendingRun
      if (runId != null) {
        const row = this.conversationList.find((c) => c.localId === this.selectedConversationLocalId)
        if (row?.serverConversationId) {
          this.clearPendingRun(row.serverConversationId)
        }
      }
      this.closeSseLocal('user_click_stop:after_api')
    },
    bumpConversationTitle(row: ChatConversationListItem, firstUserSnippet: string) {
      const t = firstUserSnippet.trim().slice(0, 36)
      const isDefault = row.title === '新会话' || row.title === '新对话'
      if (!t || (!isDefault && row.serverConversationId != null)) return
      row.title = t.length >= 36 ? `${t}…` : t
    },
    async sendUserMessage(text: string) {
      this.closeSseLocal('sendUserMessage:before_new_turn')

      const localKey = this.selectedConversationLocalId
      if (!localKey) return

      const row = this.conversationList.find((c) => c.localId === localKey)
      if (!row) return

      if (!this.messagesByConversationId[localKey]) {
        this.messagesByConversationId[localKey] = []
      }
      const msgs = this.messagesByConversationId[localKey]

      const userMsg: AiMessage = {
        id: nextMessageId(),
        localId: crypto.randomUUID(),
        role: 'user',
        content: text,
        createdAt: new Date().toISOString(),
        conversationIdSnapshot: row.serverConversationId ?? null,
      }
      msgs.push(userMsg)
      this.bumpConversationTitle(row, text)
      row.updatedAt = userMsg.createdAt
      this.clearSteps()

      const assistantId = nextMessageId()
      this.streamingAssistantId = assistantId
      this.streamingText = ''
      msgs.push({
        id: assistantId,
        localId: crypto.randomUUID(),
        role: 'assistant',
        content: '',
        createdAt: new Date().toISOString(),
        turnUserMessage: text,
      })

      if (!useMock) {
        const session = useSessionStore()
        if (!session.hasRealAiContext) {
          const m = msgs.find((x) => x.id === assistantId)
          if (m) {
            m.content =
              '联调请在 **.env** 中至少配置 **`VITE_SESSION_DEPARTMENT_ID`（单店）或 `VITE_SESSION_DISTRIBUTER_ID`（集团）** 之一为非 0，并设置 `VITE_USE_MOCK=false` 与 `VITE_API_BASE` 后重启 dev。集团与单店并存且要走集团时请设 `VITE_SESSION_AI_SCOPE_MODE=GROUP`。'
          }
          this.streamingAssistantId = null
          return
        }
      }

      /** 本条 Run 自始至终绑定此 localKey，避免切换会话后 delta 误入别列 */
      const targetLocalKey = localKey

      try {
        this.runLoading = true
        const session = useSessionStore()
        const existingServerCid =
          row.serverConversationId != null ? row.serverConversationId : undefined

        const payload = useMock
          ? {
              conversationId: existingServerCid,
              userMessage: text,
              workspaceMode: this.workspaceMode,
            }
          : {
              ...(existingServerCid !== undefined ? { conversationId: existingServerCid } : {}),
              ...(session.scopeMode !== undefined ? { scopeMode: session.scopeMode } : {}),
              userId: session.userId,
              departmentId: session.departmentId,
              distributerId: session.distributerId,
              message: text,
            }

        const result = await createAiRun(payload)

        if (typeof result.conversationId === 'number') {
          const active = this.conversationList.find((c) => c.localId === targetLocalKey)
          if (active) active.serverConversationId = result.conversationId
        }

        const { runId } = result
        this.currentRunId = runId

        // 保存 pending runId 到 localStorage，以便页面刷新后恢复
        const serverCid =
          typeof result.conversationId === 'number' ? result.conversationId : row.serverConversationId
        if (serverCid) {
          this.savePendingRun(serverCid, runId)
        }

        const readMsgs = (): AiMessage[] => this.messagesByConversationId[targetLocalKey] ?? []

        {
          const bucket = readMsgs()
          const am = bucket.find((x) => x.id === assistantId)
          if (am) {
            am.runId = runId
            if (typeof result.conversationId === 'number') am.runConversationId = result.conversationId
            am.runDebug = undefined
            am.runDebugFields = undefined
            am.runDebugRaw = undefined
            am.runDebugError = undefined
            am.runDebugHarnessNotes = undefined
            am.runDebugHttpStatus = undefined
            am.runDebugLoading = false
            am.sseResolvedQueryContextSummary = undefined
          }
        }

        const { close } = connectAiSse(runId, {
          onStep: (ev) => this.pushStep(ev),
          onDelta: (d) => {
            this.streamingText += d
            const bucket = readMsgs()
            const m = bucket.find((x) => x.id === assistantId)
            if (m) m.content = this.streamingText
          },
          onAttachment: (att) => {
            const bucket = readMsgs()
            const m = bucket.find((x) => x.id === assistantId)
            if (!m) return
            if (!m.attachments) m.attachments = []
            m.attachments.push(att)
          },
          onCostDiagnosis: (cd) => {
            const bucket = readMsgs()
            const m = bucket.find((x) => x.id === assistantId)
            if (m) m.costDiagnosis = cd
          },
          onPermissionDenied: (pd) => {
            const bucket = readMsgs()
            const m = bucket.find((x) => x.id === assistantId)
            if (!m) return
            m.permissionDenied = pd
            m.costDiagnosis = undefined
          },
          onResolvedQueryContextSummary: (patch) => {
            const bucket = readMsgs()
            const m = bucket.find((x) => x.id === assistantId)
            if (!m) return
            const prev = m.sseResolvedQueryContextSummary ?? {}
            m.sseResolvedQueryContextSummary = { ...prev, ...patch }
            const fields = buildAiRunDebugFields(
              null,
              { runId: m.runId, conversationId: m.runConversationId },
              m.sseResolvedQueryContextSummary,
            )
            m.runDebug = fields
            m.runDebugFields = fields
          },
          onFinished: () => {
            this.runLoading = false
            const r = this.conversationList.find((c) => c.localId === targetLocalKey)
            if (r) r.updatedAt = new Date().toISOString()

            const aid = assistantId
            const rid = runId
            const finishedCid =
              typeof result.conversationId === 'number' ? result.conversationId : row.serverConversationId

            const m0 = readMsgs().find((x) => x.id === aid)
            if (m0) {
              m0.runDebugLoading = true
              void getAiRunDetail(rid)
                .then((detail) => {
                  const m = readMsgs().find((x) => x.id === aid)
                  if (!m) return
                  m.runDebugRaw = detail.raw
                  const fields = buildAiRunDebugFields(detail.payload, {
                    runId: m.runId,
                    conversationId: m.runConversationId,
                  }, m.sseResolvedQueryContextSummary)
                  m.runDebug = fields
                  m.runDebugFields = fields
                  m.runDebugHttpStatus = detail.httpStatus
                  m.runDebugHarnessNotes = buildHarnessContextNotes(
                    detail.httpStatus,
                    detail.raw,
                    detail.payload,
                  )
                  m.runDebugError = undefined
                })
                .catch((e) => {
                  const m = readMsgs().find((x) => x.id === aid)
                  if (!m) return
                  const status = axios.isAxiosError(e) ? e.response?.status : undefined
                  m.runDebugHttpStatus = status
                  m.runDebugHarnessNotes = undefined
                  let msg = e instanceof Error ? e.message : String(e)
                  if (status === 404) msg = 'GET 404：可能后端重启或请求打到不同实例'
                  else if (typeof status === 'number') msg = `GET HTTP ${status}：${msg}`
                  m.runDebugError = msg
                  if (m.sseResolvedQueryContextSummary) {
                    const fieldsFromSse = buildAiRunDebugFields(
                      null,
                      { runId: m.runId, conversationId: m.runConversationId },
                      m.sseResolvedQueryContextSummary,
                    )
                    m.runDebug = fieldsFromSse
                    m.runDebugFields = fieldsFromSse
                  }
                })
                .finally(() => {
                  const m = readMsgs().find((x) => x.id === aid)
                  if (m) m.runDebugLoading = false
                  // GET 完成后也清理（兜底）
                  if (finishedCid) this.clearPendingRun(finishedCid)
                })
            }

            // 清除 pending runId
            if (finishedCid) {
              this.clearPendingRun(finishedCid)
            }

            this.closeSseLocal('sse:run_finished')
          },
          onError: () => {
            this.runLoading = false
            // error 也清理 pendingRun
            const errorCid =
              typeof result.conversationId === 'number' ? result.conversationId : row.serverConversationId
            if (errorCid) {
              this.clearPendingRun(errorCid)
            }
            this.closeSseLocal('sse:handler_error')
            const bucket = readMsgs()
            const m = bucket.find((x) => x.id === assistantId)
            if (m && !m.content) m.content = '（生成中断或出错，请稍后重试。）'
          },
        })
        this.activeSseClose = close
      } catch (e) {
        this.runLoading = false
        this.closeSseLocal('sendUserMessage:create_or_connect_failed')
        const bucket = this.messagesByConversationId[targetLocalKey]
        const m = bucket?.find((x) => x.id === assistantId)
        if (m) m.content = `请求失败：${e instanceof Error ? e.message : String(e)}`
      }
    },
  },
})
