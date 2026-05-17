import type { AiMessage } from '@/types/ai'
import { request } from './request'

/** ========== 后端返回的完整会话信息 ========== */

export interface TagInfo {
  tagId: number
  name: string
  color: string
}

export interface NotebookInfo {
  notebookId: number
  name: string
  createdAt: string
}

export interface NoteSummary {
  hasSummary: boolean
  latestNoteId: number | null
  latestTitle: string | null
}

export interface ConversationListItem {
  conversationId: number
  title: string
  conversationStatus: number
  archived: boolean
  departmentId: number
  distributerId: number
  scopeMode: number
  pinned: boolean
  updatedAt: string
  lastRunStatus: string | null
  previewText: string | null
  tags: TagInfo[]
  notebooks: NotebookInfo[]
  noteSummary: NoteSummary
  conversationType: number
}

export interface ConversationListResponse {
  total: number
  page: number
  pageSize: number
  items: ConversationListItem[]
}

export interface ConversationMessagesResponse {
  conversationId: number
  messages: AiMessage[]
}

/**
 * 后端常见两种形态：
 * 1) 扁平 `{ total, page, pageSize, items }`
 * 2) 包装 `{ code, data: { total, items, ... } }`
 * axios 的 response.data 为 HTTP 响应体整体，此处统一剥到列表结构。
 */
function normalizeConversationListResponse(
  body: unknown,
  fallbackPageSize: number,
): ConversationListResponse {
  const empty: ConversationListResponse = {
    total: 0,
    page: 1,
    pageSize: fallbackPageSize,
    items: [],
  }
  if (body == null || typeof body !== 'object') return empty

  const read = (obj: Record<string, unknown>): ConversationListResponse | null => {
    const items = obj.items
    if (!Array.isArray(items)) return null
    return {
      total: Number(obj.total ?? items.length) || 0,
      page: Number(obj.page ?? 1) || 1,
      pageSize: Number(obj.pageSize ?? fallbackPageSize) || fallbackPageSize,
      items: items as ConversationListItem[],
    }
  }

  const root = body as Record<string, unknown>
  const direct = read(root)
  if (direct) return direct

  const data = root.data
  if (data != null && typeof data === 'object' && !Array.isArray(data)) {
    const nested = read(data as Record<string, unknown>)
    if (nested) return nested
  }

  return empty
}

function normalizeConversationMessagesResponse(
  body: unknown,
  fallbackConversationId: number,
): ConversationMessagesResponse {
  const empty: ConversationMessagesResponse = {
    conversationId: fallbackConversationId,
    messages: [],
  }
  if (body == null || typeof body !== 'object') return empty

  const read = (obj: Record<string, unknown>): ConversationMessagesResponse | null => {
    const messages = obj.messages
    if (!Array.isArray(messages)) return null
    const cidRaw = obj.conversationId
    const cid =
      typeof cidRaw === 'number'
        ? cidRaw
        : cidRaw != null && Number.isFinite(Number(cidRaw))
          ? Number(cidRaw)
          : fallbackConversationId
    return {
      conversationId: cid,
      messages: messages as AiMessage[],
    }
  }

  const root = body as Record<string, unknown>
  const direct = read(root)
  if (direct) return direct

  const data = root.data
  if (data != null && typeof data === 'object' && !Array.isArray(data)) {
    const nested = read(data as Record<string, unknown>)
    if (nested) return nested
  }

  return empty
}

/** ========== API 函数 ========== */

/** 获取历史会话列表 */
export async function listConversations(
  userId: number,
  page = 1,
  pageSize = 20
): Promise<ConversationListResponse> {
  const res = await request.get<unknown>('/ai/conversations', {
    params: { userId, page, pageSize },
  })
  return normalizeConversationListResponse(res.data, pageSize)
}

/** 获取某个会话的消息 */
export async function getConversationMessages(
  conversationId: number,
  userId: number
): Promise<ConversationMessagesResponse> {
  const res = await request.get<unknown>(`/ai/conversations/${conversationId}/messages`, {
    params: { userId },
  })
  return normalizeConversationMessagesResponse(res.data, conversationId)
}

/** ========== 会话置顶/标签 ========== */

/** 置顶/取消置顶会话 */
export async function toggleConversationPin(
  conversationId: number,
  userId: number,
  pinned: boolean
): Promise<{ pinned: boolean; duplicated: boolean }> {
  const res = await request.post<{ pinned: boolean; duplicated: boolean }>(
    `/ai/conversations/${conversationId}/pin`,
    { pinned },
    { params: { userId } }
  )
  return res.data
}

/** 添加会话标签 */
export async function addConversationTag(
  conversationId: number,
  userId: number,
  tagName: string,
  tagColor: string
): Promise<{ tagId: number; duplicated: boolean }> {
  const res = await request.post<{ tagId: number; duplicated: boolean }>(
    `/ai/conversations/${conversationId}/tags`,
    { userId, tagName, tagColor }
  )
  return res.data
}

/** 添加会话笔记本 */
export async function addConversationNotebook(
  conversationId: number,
  userId: number,
  notebookName: string
): Promise<{ notebookId: number; duplicated: boolean }> {
  const res = await request.post<{ notebookId: number; duplicated: boolean }>(
    `/ai/conversations/${conversationId}/notebooks`,
    { userId, notebookName }
  )
  return res.data
}

export { createAiRun, createAiRun as createOrStartRun, stopAiRun, getAiRunDetail } from './aiApi'
