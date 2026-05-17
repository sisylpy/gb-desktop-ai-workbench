import type { CostDiagnosis } from '@/types/costDiagnosis'

export type AiWorkspaceMode =
  | 'BUSINESS_CHAT'
  | 'REPORT_GENERATION'
  | 'MARKETING_GROWTH'
  | 'OFFICE_ASSISTANT'
  | 'KNOWLEDGE_QA'
  | 'TASK_MANAGEMENT'
  | 'AUTO_SCAN'

/** 与 POST /ai/runs、`/ai/chat/conversation` 同源：单店 STORE / 集团 GROUP */
export type AiRunScopeMode = 'STORE' | 'GROUP'

export interface AiRunStartResult {
  runId: number
  /** 服务端 gb_ai_conversation_id；首轮不传 conversationId 时由服务端建会话并在本响应返回 */
  conversationId?: number
  status?: string
}

export interface SendAiMessageRequest {
  /** 后端 Long（JSON number）；与服务端确认的会话主键对齐后多轮复用 */
  conversationId?: number
  userMessage: string
  workspaceMode?: AiWorkspaceMode
  orgScope?: Record<string, unknown>
  timeRange?: Record<string, unknown>
  attachments?: Record<string, unknown>[]
}

/**
 * POST /ai/runs 请求体。
 * conversationId：**可选**；首轮可不传（服务端建会话后于响应 returning conversationId）。
 * 禁止前端自造正式会话 id，须使用响应回填的 gb_ai_conversation_id。
 * scopeMode：**可选**；请求里同时有 departmentId 又要集团广角时请显传 `GROUP`。
 */
export interface CreateAiRunRequest {
  conversationId?: number
  scopeMode?: AiRunScopeMode
  userMessage?: string
  workspaceMode?: AiWorkspaceMode
  userId?: number
  departmentId?: number
  distributerId?: number
  message?: string
  /** Run 归因与诊断（D-Advisor）：不影响 intent/path/AnswerPlan */
  advisorId?: number
}

export interface AiAttachment {
  name: string
  type: 'PDF' | 'EXCEL' | 'WORD' | 'PPT' | 'HTML'
  url: string
  exportRecordId?: number
}

/** 来自 SSE `data.permissionDenied`（见 `sse.ts`）；仅用于聊天提示，不接独立权限后台 */
export interface AiPermissionDenied {
  suggestedScope: string
  requiredPermission: string
}

/** GET /api/ai/runs/{runId} 与 SSE summary 合并后的调试展示；值为可读字符串，缺失为「未返回」 */
export interface AiRunDebugFields {
  conversationId: string
  runId: string
  effectiveIntentCode: string
  effectivePathCode: string
  effectiveTimeWindowSource: string
  startDate: string
  endDate: string
  scopeType: string
  visibleStores: string
  mentionedStore: string
  purchaseSourceType: string
  /** 主查询：范围类型 */
  queryScopeKind: string
  /** 主查询：门店 ID 列表 */
  queryStoreIds: string
  /** 主查询：真实部门 ID */
  queryRealDepartmentIds: string
  queryDistributerId: string
  /** 门店→部门映射（JSON） */
  storeToDepartmentIds: string
  /** SQL：department_id IN（含子部门）主展示 */
  expandedSqlDepartmentIds: string
  effectiveSqlDepartmentIds: string
  /** AnswerPlan 调试块当前命中的后端槽位（activeAnswerPlan / purchaseAnswerPlan / stockReduceAnswerPlan / …） */
  answerPlanPlanSource: string
  /** present: true/false（或「present: （未返回）」），与后端 dishProfitAnswerPlanPresent 对齐 */
  dishProfitAnswerPlanPresentDisplay: string
  /** parse 失败等业务提示（如解析失败时请查看控制台 raw） */
  dishProfitAnswerPlanNote: string
  /** 菜品毛利等：后端回答计划（dishProfitAnswerPlan）；present=false 或未生成时为「未生成」 */
  dishProfitAnswerPlanType: string
  dishProfitAnswerPlanSortKey: string
  dishProfitAnswerPlanSortDirection: string
  dishProfitAnswerPlanFocusRows: string
  dishProfitAnswerPlanSecondaryRows: string
  dishProfitAnswerPlanDebug: string
  /** — Revenue AnswerPlan（营收回答计划）— 独立于 path 路由的专线展示 */
  revenueAnswerPlanPlanSource: string
  revenueAnswerPlanPresentDisplay: string
  revenueAnswerPlanType: string
  revenueAnswerPlanSortKey: string
  revenueAnswerPlanSortDirection: string
  revenueAnswerPlanRevenueChannel: string
  revenueAnswerPlanFocusRows: string
  revenueAnswerPlanSecondaryRows: string
  revenueAnswerPlanDebug: string
  /** diagnosisPlan 未下发时为 true，面板只展示一行「DiagnosisPlan: 未返回」 */
  diagnosisPlanNotReturned: boolean
  diagnosisPlanPresentDisplay: string
  /** Harness 下发的扁平 diagnosis_plan_type（与新版 JSON 内 type 区分开） */
  diagnosisPlanFlatTypeDisplay: string
  diagnosisPlanType: string
  diagnosisPlanDiagnosisLevel: string
  diagnosisPlanSummary: string
  diagnosisPlanFocusFindings: string
  diagnosisPlanEvidenceRows: string
  diagnosisPlanRiskRows: string
  diagnosisPlanActionSuggestions: string
  diagnosisPlanDebugConsumedAnswerPlans: string
  diagnosisPlanDebugMissingAnswerPlans: string
  diagnosisPlanDebugUndiagnosableReason: string
  diagnosisPlanDebugFallbackUsed: string
  /** harnessDebug / SSE / 顶层 planSource（与 AnswerPlan hit 的槽位文案不同） */
  harnessDebugPlanSource: string
  usedBuildInsight: string
  buildInsightRequest: string
  buildInsightInputStoreRootIds: string
  buildInsightInputDepartmentIdsAllowFilter: string
  dishesCount: string
  salesDishCount: string
  riskLevel: string
  /** — Semantic Parse（LLM 原始语义）— LLM 语义解析结果 */
  rawIntentCode: string
  rawPathCode: string
  rawStructuredIntentDetail: string
  rawTimeAction: string
  rawScopeAction: string
  rawMentionedStore: string
  rawSelectedTools: string
  /** — Semantic Merge（语义合并）— previous context 合并结果 */
  previousScopeType: string
  previousMentionedStore: string
  currentScopeExplicit: string
  currentScopeSignal: string
  scopeOverrideReason: string
  finalScopeType: string
  finalMentionedStore: string
}

/** 业务顾问工作台：挂载在助手消息上的 AiRun GET 快照，切顾问后用于恢复调试条 / 气泡 */
export interface ConsultantAdvisorAiRunPersist {
  advisorId: number
  status?: string
  answerPreview?: string
  updatedAt: string
}

/** D-Advisor-08：挂在助手消息上的工作流运行结果卡片（对话流展示，不写后端） */
export interface ConsultantWorkflowResultCardPersist {
  advisorId?: number
  workflowId?: number
  workflowName?: string
  workflowRunId?: number
  runId?: string | number
  conversationId?: string | number
  status?: string
  resultSummary?: string
  errorMessage?: string
  finishedAt?: string
  answerPreview?: string
  /** consultantWorkflowRuntimeStore.updatedAt 同步打点（不写后端） */
  workflowRuntimeSyncedAt?: number
  /** GET workflow-runs 成功时间戳（调试用） */
  workflowGetSyncedAt?: number
}

export interface AiMessage {
  id: number
  /** 后端消息类型（顾问会话等）；可选 */
  messageType?: string
  /** 后端消息主键（GET /messages）；流式未入库前可能为空 */
  messageId?: number
  /** 前端列表 key：无 messageId 时用稳定随机 id */
  localId?: string
  role: 'user' | 'assistant' | 'system'
  content: string
  createdAt: string
  updatedAt?: string
  /** 消息状态：pending / completed / failed 等 */
  status?: string
  attachments?: AiAttachment[]
  /** 仅来自真实 SSE `answer_delta.data.costDiagnosis`，勿依赖 GET run 预览 */
  costDiagnosis?: CostDiagnosis
  /** SSE `data.permissionDenied`（常为 answer_delta，亦可能出现在其它带 data 的帧） */
  permissionDenied?: AiPermissionDenied
  /** 仅助手：对应本轮用户原文（多轮 / Replay） */
  turnUserMessage?: string
  /** 仅用户：发出此条前，会话已知的服务端 conversationId（首轮为 null） */
  conversationIdSnapshot?: number | null
  /** POST /api/ai/runs 成功后写入当前助手消息，供 Run 调试 */
  runId?: number
  /** 与 run 同轮次返回的 gb_ai_conversation_id（服务端） */
  runConversationId?: number
  /** 消息图钉状态（来自 messages 接口） */
  pinned?: boolean
  /** 消息图钉 ID（来自 messages 接口） */
  pinId?: number | null
  /** 是否已从该条 assistant 消息保存过工作笔记（GET /messages） */
  noted?: boolean
  /** 对应工作笔记 id（GET /messages） */
  noteId?: number | null
  /** GET /api/ai/runs/{runId} 解析后的关键调试字段 */
  runDebug?: AiRunDebugFields | null
  /** 与 runDebug 相同快照，便于导出 / Replay 命名 */
  runDebugFields?: AiRunDebugFields | null
  runDebugLoading?: boolean
  runDebugError?: string
  /** GET run 的 HTTP 状态（成功或 axios 失败时尽量写入） */
  runDebugHttpStatus?: number
  /** harness 说明（不报错，仅调试区文案） */
  runDebugHarnessNotes?: string
  /** 完整 GET 响应，供 JSON 折叠查看 */
  runDebugRaw?: unknown
  /**
   * SSE answer_delta.data.resolvedQueryContextSummary 合并层（与 GET 同源 summarize；
   * GET 返回后会与 payload 合并，GET 覆盖同名字段）。
   */
  sseResolvedQueryContextSummary?: Record<string, unknown>
  /**
   * 业务顾问页：`POST /api/ai/runs` / `GET /api/ai/runs/{id}` 轮次快照（不参与 SSE）。
   */
  consultantAdvisorAiRun?: ConsultantAdvisorAiRunPersist
  /** 业务顾问线程内曾插入的默认欢迎语（仅存旧数据）；新会话不再写入 */
  consultantDefaultWelcome?: boolean
  /** 业务顾问线程：右侧/推荐发起的 workflow_run 摘要卡片（D-Advisor-08） */
  consultantWorkflowResult?: ConsultantWorkflowResultCardPersist
  /**
   * 顾问线程内前台判别用途（不写后端）。
   * 例如「让顾问解读工作流结果」对应 workflow_explanation，便于 hydrate / 调试。
   */
  consultantLocalMessagePurpose?: string
}
