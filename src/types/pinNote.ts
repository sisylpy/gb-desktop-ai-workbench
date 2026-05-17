/** 图钉 / 工作笔记 类型定义 */

/** 来源类型 */
export type SourceType = 'RUN' | 'MESSAGE' | 'SELECTION'

/** 来源快照 */
export interface SourceSnapshot {
  sourceType: SourceType
  conversationId: string
  runId?: string
  messageId?: string
  sourceTitle: string
  sourceTextSnapshot: string
  sourceAnswerPreview: string
  sourceCreatedAt: string
  sourceRole: 'user' | 'assistant' | 'system'
  sourceAgentName?: string
}

/** 图钉 */
export interface Pin {
  id: number
  userId: string
  title: string
  sourceSnapshot: SourceSnapshot
  createdAt: string
  isActive: boolean
}

/** 工作笔记 */
export interface WorkNote {
  id: number
  userId: string
  title: string
  content: string
  primarySource?: SourceSnapshot
  fromPinId?: number
  createdAt: string
  updatedAt: string
  isDeleted: boolean
}

/** 创建图钉请求 */
export interface CreatePinRequest {
  userId: string
  conversationId: string
  title: string
  sourceSnapshot: SourceSnapshot
}

/** 创建笔记请求 */
export interface CreateNoteRequest {
  userId: string
  title: string
  content: string
  primarySource?: SourceSnapshot
  fromPinId?: number
}

/** 更新笔记请求 */
export interface UpdateNoteRequest {
  title: string
  content: string
}
