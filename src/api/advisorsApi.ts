import { request } from './request'
import type {
  AdvisorConversationDTO,
  AdvisorConversationMessage,
  AdvisorDetail,
  AdvisorSummary,
  AdvisorWorkflowBinding,
  AdvisorWorkflowRunItem,
  AiRunAnswerPreview,
  WorkflowRunCreateResult,
  WorkflowRunRecordDetail,
} from '@/types/advisor'
import type { AiRunScopeMode } from '@/types/ai'
import type { WorkflowCatalogItem } from '@/types/workflow'

function readRecord(body: unknown): Record<string, unknown> | null {
  if (body == null || typeof body !== 'object' || Array.isArray(body)) return null
  return body as Record<string, unknown>
}

/** 兼容 `{ code, data }` 与裸数据 */
export function unwrapEnvelope(body: unknown): unknown {
  const r = readRecord(body)
  if (!r) return body
  if ('data' in r && r.data !== undefined) return r.data
  return body
}

export function assertApiOk(body: unknown): void {
  const r = readRecord(body)
  if (!r) return
  const code = r.code
  if (typeof code === 'number' && code !== 0) {
    const msg = r.message ?? r.msg ?? `业务错误 code=${code}`
    throw new Error(typeof msg === 'string' ? msg : String(msg))
  }
}

function pickStr(obj: Record<string, unknown>, keys: string[]): string | undefined {
  for (const k of keys) {
    const v = obj[k]
    if (typeof v === 'string' && v.trim()) return v.trim()
  }
  return undefined
}

function pickNum(obj: Record<string, unknown>, keys: string[]): number | undefined {
  for (const k of keys) {
    const v = obj[k]
    if (typeof v === 'number' && Number.isFinite(v)) return v
    if (v != null && Number.isFinite(Number(v))) return Number(v)
  }
  return undefined
}

function mapAdvisorSummary(raw: unknown): AdvisorSummary | null {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return null
  const o = raw as Record<string, unknown>
  const id = pickNum(o, ['id', 'advisorId'])
  const name = pickStr(o, ['name', 'title', 'displayName', 'advisorName'])
  if (id == null || !name) return null
  return {
    id,
    name,
    code: pickStr(o, ['code', 'advisorCode']),
    subtitle: pickStr(o, ['subtitle', 'subTitle']),
    description: pickStr(o, ['description', 'desc', 'summary']),
  }
}

function normalizeAdvisorList(body: unknown): AdvisorSummary[] {
  const inner = unwrapEnvelope(body)
  let arr: unknown[]
  if (Array.isArray(inner)) arr = inner
  else {
    const rec = readRecord(inner)
    const items = rec?.items ?? rec?.list ?? rec?.records
    arr = Array.isArray(items) ? items : []
  }
  const out: AdvisorSummary[] = []
  for (const x of arr) {
    const m = mapAdvisorSummary(x)
    if (m) out.push(m)
  }
  return out
}

function mapAdvisorDetail(raw: unknown): AdvisorDetail | null {
  const base = mapAdvisorSummary(raw)
  if (!base) return null
  const o = raw as Record<string, unknown>
  let caps: string[] | undefined
  const c = o.capabilities ?? o.abilityList ?? o.abilities
  if (Array.isArray(c)) {
    caps = c.map((x) => String(x)).filter(Boolean)
  }
  let examples: string[] | undefined
  const eq = o.exampleQuestions ?? o.sampleQuestions ?? o.examples ?? o.quickQuestions
  if (Array.isArray(eq)) {
    examples = eq.map((x) => String(x)).filter(Boolean)
  }
  return { ...base, capabilities: caps, exampleQuestions: examples }
}

/** GET /api/ai/advisors */
export async function fetchAdvisorList(): Promise<AdvisorSummary[]> {
  const res = await request.get<unknown>('/ai/advisors')
  assertApiOk(res.data)
  return normalizeAdvisorList(res.data)
}

export type FetchAdvisorConversationParams = {
  userId: number
  departmentId?: number
  distributerId?: number
  scopeMode?: AiRunScopeMode
}

function mapAdvisorConversationMessage(raw: unknown): AdvisorConversationMessage | null {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return null
  const o = raw as Record<string, unknown>
  const messageId = pickNum(o, ['messageId', 'message_id', 'id'])
  if (messageId == null) return null
  const roleRaw = pickStr(o, ['role']) ?? ''
  const role = roleRaw.trim().toLowerCase()
  if (role !== 'user' && role !== 'assistant') return null
  const contentRaw = o.content ?? o.text ?? o.body
  const content =
    typeof contentRaw === 'string'
      ? contentRaw
      : pickStr(o, ['content', 'text', 'body']) ?? ''
  const runId = pickNum(o, ['runId', 'run_id'])
  let pinId: number | null | undefined
  const pi = o.pinId ?? o.pin_id
  if (pi === null) pinId = null
  else if (pi !== undefined && Number.isFinite(Number(pi))) pinId = Number(pi)

  let noteId: number | null | undefined
  const ni = o.noteId ?? o.note_id
  if (ni === null) noteId = null
  else if (ni !== undefined && Number.isFinite(Number(ni))) noteId = Number(ni)

  const pinnedRaw = o.pinned ?? o.isPinned ?? o.is_pinned
  const pinned =
    pinnedRaw === true ||
    pinnedRaw === 1 ||
    String(pinnedRaw).toLowerCase() === 'true'

  const notedRaw = o.noted ?? o.isNoted ?? o.is_noted
  const noted =
    notedRaw === true ||
    notedRaw === 1 ||
    String(notedRaw).toLowerCase() === 'true'

  return {
    messageId,
    role,
    messageType: pickStr(o, ['messageType', 'message_type']),
    content,
    status: pickStr(o, ['status', 'state']),
    runId: runId ?? undefined,
    pinned,
    pinId,
    noted,
    noteId,
    createdAt: pickStr(o, ['createdAt', 'created_at']),
    updatedAt: pickStr(o, ['updatedAt', 'updated_at']),
    createTime: pickStr(o, ['createTime', 'create_time', 'gmtCreate']),
    updateTime: pickStr(o, ['updateTime', 'update_time', 'gmtModified']),
  }
}

function mapAdvisorConversationDTO(inner: unknown): AdvisorConversationDTO {
  const rec = readRecord(inner)
  if (!rec) throw new Error('顾问会话响应格式异常')
  const advisorId = pickNum(rec, ['advisorId', 'advisor_id'])
  const conversationId = pickNum(rec, ['conversationId', 'conversation_id'])
  if (advisorId == null || conversationId == null) {
    throw new Error('顾问会话响应缺少 advisorId / conversationId')
  }
  const rawMsgs = rec.messages ?? rec.items
  const arr = Array.isArray(rawMsgs) ? rawMsgs : []
  const messages: AdvisorConversationMessage[] = []
  for (const x of arr) {
    const m = mapAdvisorConversationMessage(x)
    if (m) messages.push(m)
  }
  return {
    advisorId,
    conversationId,
    conversationType: pickStr(rec, ['conversationType', 'conversation_type']),
    threadKind: pickStr(rec, ['threadKind', 'thread_kind']),
    title: pickStr(rec, ['title']),
    messages,
  }
}

/** GET /api/ai/advisors/{advisorId}/conversation */
export async function fetchAdvisorConversation(
  advisorId: number,
  params: FetchAdvisorConversationParams,
): Promise<AdvisorConversationDTO> {
  const qp: Record<string, unknown> = { userId: params.userId }
  if (params.departmentId !== undefined) qp.departmentId = params.departmentId
  if (params.distributerId !== undefined) qp.distributerId = params.distributerId
  if (params.scopeMode !== undefined) qp.scopeMode = params.scopeMode
  const res = await request.get<unknown>(`/ai/advisors/${advisorId}/conversation`, {
    params: qp,
  })
  assertApiOk(res.data)
  const inner = unwrapEnvelope(res.data)
  return mapAdvisorConversationDTO(inner)
}

/** GET /api/ai/advisors/{advisorId} */
export async function fetchAdvisorDetail(advisorId: number): Promise<AdvisorDetail | null> {
  const res = await request.get<unknown>(`/ai/advisors/${advisorId}`)
  assertApiOk(res.data)
  const inner = unwrapEnvelope(res.data)
  return mapAdvisorDetail(inner)
}

function mapWorkflowBinding(raw: unknown): AdvisorWorkflowBinding | null {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return null
  const o = raw as Record<string, unknown>
  const workflowId = pickNum(o, ['workflowId', 'id'])
  const name = pickStr(o, ['name', 'title', 'label', 'workflowName'])
  if (workflowId == null || !name) return null
  let enabled = true
  if (o.disabled === true || o.enable === false || o.enabled === false) enabled = false
  const dis = o.disabled
  if (typeof dis === 'number' && dis !== 0) enabled = false
  const en = o.enabled
  if (typeof en === 'boolean') enabled = en
  if (typeof en === 'number') enabled = en !== 0
  return {
    workflowId,
    name,
    description: pickStr(o, ['description', 'desc', 'summary']),
    enabled,
  }
}

/** GET /api/ai/advisors/{advisorId}/workflows */
export async function fetchAdvisorWorkflows(advisorId: number): Promise<AdvisorWorkflowBinding[]> {
  const res = await request.get<unknown>(`/ai/advisors/${advisorId}/workflows`)
  assertApiOk(res.data)
  const inner = unwrapEnvelope(res.data)
  const arr = Array.isArray(inner) ? inner : readRecord(inner)?.items
  if (!Array.isArray(arr)) return []
  const out: AdvisorWorkflowBinding[] = []
  for (const x of arr) {
    const m = mapWorkflowBinding(x)
    if (m) out.push(m)
  }
  return out
}

function mapAdvisorWorkflowRun(raw: unknown): AdvisorWorkflowRunItem | null {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return null
  const o = raw as Record<string, unknown>
  const workflowRunId = pickNum(o, ['workflowRunId', 'id', 'runId'])
  if (workflowRunId == null) return null
  const workflowName =
    pickStr(o, ['workflowName', 'name', 'title']) ??
    pickStr(o, ['workflowCode', 'code']) ??
    `工作流运行 #${workflowRunId}`
  const status = pickStr(o, ['status', 'state']) ?? 'UNKNOWN'
  const createTime =
    pickStr(o, ['createTime', 'createdAt', 'gmtCreate', 'create_time']) ?? ''
  return {
    workflowRunId,
    workflowId: pickNum(o, ['workflowId']),
    workflowCode: pickStr(o, ['workflowCode', 'workflow_code']),
    workflowName,
    advisorId: pickNum(o, ['advisorId']),
    userId: pickNum(o, ['userId']),
    status,
    resultSummary: pickStr(o, ['resultSummary', 'summary']),
    errorMessage: pickStr(o, ['errorMessage', 'error', 'errMsg']),
    createTime,
    updateTime: pickStr(o, ['updateTime', 'updatedAt', 'gmtModified', 'update_time']),
  }
}

function normalizeAdvisorWorkflowRuns(body: unknown): AdvisorWorkflowRunItem[] {
  const inner = unwrapEnvelope(body)
  let arr: unknown[]
  if (Array.isArray(inner)) arr = inner
  else {
    const rec = readRecord(inner)
    const items = rec?.items ?? rec?.list ?? rec?.records
    arr = Array.isArray(items) ? items : []
  }
  const out: AdvisorWorkflowRunItem[] = []
  for (const x of arr) {
    const m = mapAdvisorWorkflowRun(x)
    if (m) out.push(m)
  }
  return out
}

/** GET /api/ai/advisors/{advisorId}/workflow-runs?userId=&limit= */
export async function fetchAdvisorWorkflowRuns(
  advisorId: number,
  opts: { userId: number; limit?: number },
): Promise<AdvisorWorkflowRunItem[]> {
  const limit = opts.limit ?? 10
  const res = await request.get<unknown>(`/ai/advisors/${advisorId}/workflow-runs`, {
    params: { userId: opts.userId, limit },
  })
  assertApiOk(res.data)
  return normalizeAdvisorWorkflowRuns(res.data)
}

function mapWorkflowCatalogItem(raw: unknown): WorkflowCatalogItem | null {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return null
  const o = raw as Record<string, unknown>
  const workflowId = pickNum(o, ['workflowId', 'id'])
  const name = pickStr(o, ['name', 'title', 'workflowName'])
  if (workflowId == null || !name) return null
  return {
    workflowId,
    code: pickStr(o, ['code', 'workflowCode']),
    name,
    description: pickStr(o, ['description', 'desc', 'summary']),
    category: pickStr(o, ['category', 'categoryName', 'group']),
    sortOrder: pickNum(o, ['sortOrder', 'sort', 'order']),
    intentCode: pickStr(o, ['intentCode', 'intent']),
    pathCode: pickStr(o, ['pathCode', 'path']),
    harnessEntryType: pickStr(o, ['harnessEntryType', 'entryType']),
    harnessPathKey: pickStr(o, ['harnessPathKey', 'harnessKey']),
  }
}

function normalizeWorkflowCatalog(body: unknown): WorkflowCatalogItem[] {
  const inner = unwrapEnvelope(body)
  let arr: unknown[]
  if (Array.isArray(inner)) arr = inner
  else {
    const rec = readRecord(inner)
    const items = rec?.items ?? rec?.list ?? rec?.records
    arr = Array.isArray(items) ? items : []
  }
  const out: WorkflowCatalogItem[] = []
  for (const x of arr) {
    const m = mapWorkflowCatalogItem(x)
    if (m) out.push(m)
  }
  out.sort((a, b) => {
    const sa = a.sortOrder ?? Number.MAX_SAFE_INTEGER
    const sb = b.sortOrder ?? Number.MAX_SAFE_INTEGER
    if (sa !== sb) return sa - sb
    return a.name.localeCompare(b.name, 'zh-Hans-CN')
  })
  return out
}

/** GET /api/ai/workflows */
export async function fetchWorkflowCatalog(): Promise<WorkflowCatalogItem[]> {
  const res = await request.get<unknown>('/ai/workflows')
  assertApiOk(res.data)
  return normalizeWorkflowCatalog(res.data)
}

export type RunWorkflowBody = {
  userId: number
  distributerId: number
  departmentId?: number
  /** 与集团 / 单店语义对齐；未配置 env 时可不传 */
  scopeMode?: AiRunScopeMode
  /** 业务顾问场景传入；全局工作流中心不传 */
  advisorId?: number
  inputParams: Record<string, unknown>
}

function pickBridgeRunId(rec: Record<string, unknown>): string | number | undefined {
  const v = rec.runId ?? rec.aiRunId
  if (typeof v === 'string' && v.trim()) return v.trim()
  if (typeof v === 'number' && Number.isFinite(v)) return v
  return undefined
}

/** POST /api/ai/workflows/{workflowId}/run */
export async function runWorkflow(
  workflowId: number,
  body: RunWorkflowBody,
): Promise<WorkflowRunCreateResult> {
  const payload: Record<string, unknown> = {
    userId: body.userId,
    distributerId: body.distributerId,
    inputParams: body.inputParams ?? {},
  }
  if (body.departmentId !== undefined) {
    payload.departmentId = body.departmentId
  }
  if (body.scopeMode !== undefined) payload.scopeMode = body.scopeMode
  if (body.advisorId != null) payload.advisorId = body.advisorId
  const res = await request.post<unknown>(`/ai/workflows/${workflowId}/run`, payload)
  assertApiOk(res.data)
  const inner = unwrapEnvelope(res.data)
  const rec = readRecord(inner)
  if (!rec) throw new Error('工作流响应格式异常')
  const wfOnlyId = pickNum(rec, ['workflowRunId'])
  const bridgeRunId = pickBridgeRunId(rec)
  const workflowRunId = wfOnlyId ?? undefined
  const status = pickStr(rec, ['status', 'state']) ?? 'UNKNOWN'

  if (workflowRunId === undefined && bridgeRunId === undefined) {
    throw new Error('响应缺少 workflowRunId / runId')
  }

  let conversationId: string | number | undefined
  const cid = rec.conversationId ?? rec.gbAiConversationId
  if (typeof cid === 'string' && cid.trim()) conversationId = cid.trim()
  else if (typeof cid === 'number' && Number.isFinite(cid)) conversationId = cid

  return {
    workflowRunId,
    runId: bridgeRunId,
    conversationId,
    status,
  }
}

/** GET /api/ai/runs/{runId}（Bridge 预览，不参与 SSE） */
export async function fetchAiRun(runId: string | number): Promise<AiRunAnswerPreview> {
  const enc = encodeURIComponent(String(runId))
  const res = await request.get<unknown>(`/ai/runs/${enc}`)
  assertApiOk(res.data)
  const inner = unwrapEnvelope(res.data)
  const rec = readRecord(inner)
  const answerPreview =
    rec != null ? pickStr(rec, ['answerPreview', 'answer_preview', 'answerPreviewText']) : undefined

  let advisorId: number | null | undefined
  if (rec) {
    const raw = rec.advisorId ?? rec.advisor_id
    if (raw === null) advisorId = null
    else if (raw !== undefined && Number.isFinite(Number(raw))) advisorId = Number(raw)
    else advisorId = undefined
  }

  const rid =
    rec != null ? pickNum(rec, ['runId', 'run_id']) : undefined

  const status = rec != null ? pickStr(rec, ['status', 'state']) : undefined
  const runNum = Number(runId)
  return {
    runId:
      rid ??
      (typeof runId === 'number' && Number.isFinite(runId)
        ? runId
        : Number.isFinite(runNum)
          ? runNum
          : undefined),
    advisorId,
    status,
    answerPreview,
  }
}

/** 与工作流 POST 成功横幅一致的文案（不改变 SSE / 聊天链路） */
export function formatWorkflowLaunchNotice(res: WorkflowRunCreateResult): string {
  const wf = res.workflowRunId != null ? String(res.workflowRunId) : '—'
  const rid = res.runId != null ? String(res.runId) : '—'
  return `工作流已发起，状态：${res.status}，workflowRunId：${wf}，runId：${rid}`
}

function mapWorkflowRunRecordDetail(raw: unknown): WorkflowRunRecordDetail {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const o = raw as Record<string, unknown>
  const workflowRunId = pickNum(o, ['workflowRunId', 'id'])
  const advisorRaw = o.advisorId ?? o.advisor_id
  let advisorId: number | undefined
  if (advisorRaw !== undefined && advisorRaw !== null && Number.isFinite(Number(advisorRaw))) {
    advisorId = Number(advisorRaw)
  }

  let conversationId: string | number | undefined
  const cid = o.conversationId ?? o.gbAiConversationId
  if (typeof cid === 'string' && cid.trim()) conversationId = cid.trim()
  else if (typeof cid === 'number' && Number.isFinite(cid)) conversationId = cid

  return {
    workflowRunId: workflowRunId ?? undefined,
    runId: pickBridgeRunId(o),
    status: pickStr(o, ['status', 'state']),
    resultSummary: pickStr(o, ['resultSummary', 'result_summary', 'summary']),
    finishedAt: pickStr(o, ['finishedAt', 'finished_at', 'finishTime', 'gmtFinish']),
    errorMessage: pickStr(o, ['errorMessage', 'error_message', 'error', 'errMsg']),
    advisorId,
    workflowId: pickNum(o, ['workflowId', 'workflow_id']) ?? undefined,
    workflowCode: pickStr(o, ['workflowCode', 'code']),
    workflowName: pickStr(o, ['workflowName', 'name', 'title']),
    conversationId,
  }
}

/** GET /api/ai/workflow-runs/{workflowRunId} */
export async function fetchWorkflowRun(workflowRunId: number): Promise<WorkflowRunRecordDetail> {
  const res = await request.get<unknown>(`/ai/workflow-runs/${workflowRunId}`)
  assertApiOk(res.data)
  const inner = unwrapEnvelope(res.data)
  return mapWorkflowRunRecordDetail(inner)
}
