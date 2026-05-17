/** 后端顾问 / 工作流相关（字段兼容多种命名） */

export type AdvisorSummary = {
  id: number
  name: string
  /** 可选业务编码 */
  code?: string
  subtitle?: string
  description?: string
}

export type AdvisorDetail = AdvisorSummary & {
  capabilities?: string[]
  /** 示例问题 */
  exampleQuestions?: string[]
}

export type AdvisorWorkflowBinding = {
  workflowId: number
  name: string
  description?: string
  /** 未返回时视为可用；仅显式禁用项排除 */
  enabled?: boolean
}

/** POST /api/ai/workflows/{workflowId}/run（Bridge 打通后可含 AI runId） */
export type WorkflowRunCreateResult = {
  /** 工作流运行表主键 */
  workflowRunId?: number
  /** Bridge AI Run，用于 GET /api/ai/runs/{runId} */
  runId?: string | number
  conversationId?: string | number
  status: string
}

/** GET /api/ai/runs/{runId}，与工作台 SSE / AnswerPlan 无关的补充预览 */
export type AiRunAnswerPreview = {
  runId?: number
  advisorId?: number | null
  status?: string
  answerPreview?: string
}

/** GET /api/ai/workflow-runs/{workflowRunId} 单条详情 */
export type WorkflowRunRecordDetail = {
  workflowRunId?: number
  runId?: string | number
  status?: string
  resultSummary?: string
  finishedAt?: string
  errorMessage?: string
  advisorId?: number
  workflowId?: number
  workflowCode?: string
  workflowName?: string
  conversationId?: string | number
}

/** GET /api/ai/advisors/{advisorId}/conversation */
export type AdvisorConversationMessage = {
  messageId: number
  role: 'user' | 'assistant' | string
  /** 后端消息类型（若有） */
  messageType?: string
  content: string
  status?: string
  runId?: number
  pinned?: boolean
  pinId?: number | null
  noted?: boolean
  noteId?: number | null
  createdAt?: string
  updatedAt?: string
  createTime?: string
  updateTime?: string
}

/** GET /api/ai/advisors/{advisorId}/conversation → data */
export type AdvisorConversationDTO = {
  advisorId: number
  conversationId: number
  conversationType?: string
  threadKind?: string
  title?: string
  messages: AdvisorConversationMessage[]
}

/** GET /api/ai/advisors/{advisorId}/workflow-runs */
export type AdvisorWorkflowRunItem = {
  workflowRunId: number
  workflowId?: number
  workflowCode?: string
  workflowName: string
  advisorId?: number
  userId?: number
  status: string
  resultSummary?: string
  errorMessage?: string
  createTime: string
  updateTime?: string
}
