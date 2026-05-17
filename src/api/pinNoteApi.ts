import { request } from './request'
import type {
  Pin,
  WorkNote,
  SourceSnapshot,
  SourceType,
  CreatePinRequest,
  CreateNoteRequest,
  UpdateNoteRequest,
} from '@/types/pinNote'

/**
 * 剥壳：后端可能是裸数组，或 CommonResult / 分页包一层。
 */
function normalizeToArray(body: unknown): unknown[] | null {
  if (body == null) return null
  if (Array.isArray(body)) return body
  if (typeof body !== 'object') return null
  const o = body as Record<string, unknown>

  const asArr = (v: unknown): unknown[] | null => (Array.isArray(v) ? v : null)

  let a = asArr(o.data)
  if (a) return a

  if (o.data != null && typeof o.data === 'object' && !Array.isArray(o.data)) {
    const d = o.data as Record<string, unknown>
    for (const key of ['list', 'records', 'items', 'rows', 'content', 'pins', 'notes']) {
      a = asArr(d[key])
      if (a) return a
    }
  }

  for (const key of ['list', 'records', 'items', 'rows', 'content', 'pins', 'notes']) {
    a = asArr(o[key])
    if (a) return a
  }

  return null
}

function parseListResponseRaw(raw: unknown): unknown[] {
  return normalizeToArray(raw) ?? []
}

/** GET .../pins 常见扁平 DTO → 前端 Pin（含 sourceSnapshot、isActive） */
function mapPinDtoToPin(row: unknown): Pin | null {
  if (!row || typeof row !== 'object') return null
  const r = row as Record<string, unknown>
  const id = Number(r.id)
  if (!Number.isFinite(id)) return null

  const nested = r.sourceSnapshot
  if (nested && typeof nested === 'object') {
    const snap = nested as Record<string, unknown>
    const sourceRoleRaw = snap.sourceRole ?? r.sourceRole
    const sourceRole: SourceSnapshot['sourceRole'] =
      sourceRoleRaw === 'user' || sourceRoleRaw === 'system' ? sourceRoleRaw : 'assistant'
    return {
      id,
      userId: String(r.userId ?? ''),
      title: String(r.title ?? ''),
      createdAt: String(r.createdAt ?? ''),
      isActive: r.isActive !== false && r.isActive !== 0,
      sourceSnapshot: {
        sourceType: (snap.sourceType as SourceType) ?? 'MESSAGE',
        conversationId: String(snap.conversationId ?? r.conversationId ?? ''),
        runId:
          snap.runId != null
            ? String(snap.runId)
            : r.runId != null
              ? String(r.runId)
              : undefined,
        messageId:
          snap.messageId != null
            ? String(snap.messageId)
            : r.messageId != null
              ? String(r.messageId)
              : undefined,
        sourceTitle: String(snap.sourceTitle ?? r.title ?? ''),
        sourceTextSnapshot: String(
          snap.sourceTextSnapshot ?? r.sourceAnswerPreview ?? r.title ?? '',
        ),
        sourceAnswerPreview: String(
          snap.sourceAnswerPreview ?? r.sourceAnswerPreview ?? r.title ?? '',
        ),
        sourceCreatedAt: String(
          snap.sourceCreatedAt ?? r.sourceCreatedAt ?? r.createdAt ?? '',
        ),
        sourceRole,
        sourceAgentName:
          snap.sourceAgentName != null ? String(snap.sourceAgentName) : undefined,
      },
    }
  }

  const preview = String(r.sourceAnswerPreview ?? r.title ?? '')
  const sourceCreatedAt = String(r.sourceCreatedAt ?? r.createdAt ?? '')
  const sourceRoleRaw = r.sourceRole
  const sourceRole: SourceSnapshot['sourceRole'] =
    sourceRoleRaw === 'user' || sourceRoleRaw === 'system' ? sourceRoleRaw : 'assistant'

  return {
    id,
    userId: String(r.userId ?? ''),
    title: String(r.title ?? ''),
    createdAt: String(r.createdAt ?? ''),
    isActive: r.isActive !== false && r.isActive !== 0,
    sourceSnapshot: {
      sourceType: (r.sourceType as SourceType) ?? 'MESSAGE',
      conversationId: String(r.conversationId ?? ''),
      runId: r.runId != null ? String(r.runId) : undefined,
      messageId: r.messageId != null ? String(r.messageId) : undefined,
      sourceTitle: String(r.title ?? '').slice(0, 120),
      sourceTextSnapshot: preview,
      sourceAnswerPreview: preview,
      sourceCreatedAt,
      sourceRole,
    },
  }
}

function parsePinListResponse(raw: unknown): Pin[] {
  const arr = parseListResponseRaw(raw)
  const out: Pin[] = []
  for (const item of arr) {
    const p = mapPinDtoToPin(item)
    if (p) out.push(p)
  }
  return out
}

/** GET .../notes 扁平 DTO → WorkNote */
function mapNoteDtoToWorkNote(row: unknown): WorkNote | null {
  if (!row || typeof row !== 'object') return null
  const r = row as Record<string, unknown>
  const id = Number(r.id)
  if (!Number.isFinite(id)) return null

  const content = String(r.content ?? r.sourceAnswerPreview ?? r.body ?? '')
  const createdAt = String(r.createdAt ?? '')
  const updatedAt = String(r.updatedAt ?? r.createdAt ?? '')
  const title = String(r.title ?? '')
  const conversationId = r.conversationId != null ? String(r.conversationId) : ''
  const messageId = r.messageId != null ? String(r.messageId) : undefined
  const preview = content.slice(0, 280)
  const sourceRoleRaw = r.sourceRole
  const sourceRole: SourceSnapshot['sourceRole'] =
    sourceRoleRaw === 'user' || sourceRoleRaw === 'system' ? sourceRoleRaw : 'assistant'

  if (r.primarySource && typeof r.primarySource === 'object') {
    const contentStr = typeof r.content === 'string' ? r.content : String(r.content ?? '')
    return {
      id,
      userId: String(r.userId ?? ''),
      title,
      content: contentStr,
      createdAt,
      updatedAt,
      isDeleted: r.isDeleted === true || r.isDeleted === 1,
      fromPinId:
        r.fromPinId != null && Number.isFinite(Number(r.fromPinId))
          ? Number(r.fromPinId)
          : undefined,
      primarySource: r.primarySource as SourceSnapshot,
    }
  }

  return {
    id,
    userId: String(r.userId ?? ''),
    title,
    content: content || preview,
    createdAt,
    updatedAt,
    isDeleted: r.isDeleted === true || r.isDeleted === 1,
    fromPinId:
      r.fromPinId != null && Number.isFinite(Number(r.fromPinId))
        ? Number(r.fromPinId)
        : undefined,
    primarySource:
      messageId || conversationId
        ? {
            sourceType: (r.sourceType as SourceType) ?? 'MESSAGE',
            conversationId,
            messageId,
            sourceTitle: title.slice(0, 80) || '回答',
            sourceTextSnapshot: content || preview,
            sourceAnswerPreview: String(r.sourceAnswerPreview ?? preview),
            sourceCreatedAt: String(r.sourceCreatedAt ?? createdAt),
            sourceRole,
            ...(r.runId != null ? { runId: String(r.runId) } : {}),
          }
        : undefined,
  }
}

function parseWorkNoteListResponse(raw: unknown): WorkNote[] {
  const arr = parseListResponseRaw(raw)
  const out: WorkNote[] = []
  for (const item of arr) {
    const n = mapNoteDtoToWorkNote(item)
    if (n) out.push(n)
  }
  return out
}

async function getPinsWithFallback(conversationId: number, userId: number): Promise<Pin[]> {
  const tryLegacy = async (): Promise<Pin[]> => {
    try {
      const res = await request.get<unknown>('/ai/work-pins', {
        params: { conversationId: String(conversationId), userId: String(userId) },
      })
      return parsePinListResponse(res.data)
    } catch (err) {
      console.warn('[pinNoteApi] GET /ai/work-pins 失败，图钉列表为空（可依赖消息里的 pinned 回填侧栏）', err)
      return []
    }
  }

  try {
    const res = await request.get<unknown>(`/ai/conversations/${conversationId}/pins`, {
      params: { userId },
    })
    return parsePinListResponse(res.data)
  } catch (err) {
    console.warn('[pinNoteApi] GET .../conversations/.../pins 不可用，回退 /ai/work-pins', err)
    return tryLegacy()
  }
}

async function getNotesWithFallback(conversationId: number, userId: number): Promise<WorkNote[]> {
  const tryLegacy = async (): Promise<WorkNote[]> => {
    try {
      const res = await request.get<unknown>('/ai/work-notes', {
        params: { conversationId: String(conversationId), userId: String(userId) },
      })
      return parseWorkNoteListResponse(res.data)
    } catch (err) {
      console.warn('[pinNoteApi] GET /ai/work-notes 失败，笔记列表为空（可依赖消息里的 noted 回填侧栏）', err)
      return []
    }
  }

  try {
    const res = await request.get<unknown>(`/ai/conversations/${conversationId}/notes`, {
      params: { userId },
    })
    return parseWorkNoteListResponse(res.data)
  } catch (err) {
    console.warn('[pinNoteApi] GET .../conversations/.../notes 不可用，回退 /ai/work-notes', err)
    return tryLegacy()
  }
}

/**
 * 本会话「工作沉淀」列表依赖后台（与 conversation.pinned / noteSummary 无关）：
 * - GET /ai/conversations/{conversationId}/pins?userId=
 * - GET /ai/conversations/{conversationId}/notes?userId=
 * 响应可为数组，或 { data: [] } / { data: { records: [] } } 等。
 * 若上述路径 404，会回退 GET /ai/work-pins、GET /ai/work-notes（query 带 conversationId）。
 */

/** ========== 图钉 API ========== */

/** 创建图钉 */
export async function createPin(data: CreatePinRequest): Promise<Pin> {
  const res = await request.post<Pin>('/ai/work-pins', data)
  return res.data
}

/** 获取图钉列表（历史：query 方式，优先不再使用） */
export async function listPins(conversationId: string, userId: string): Promise<Pin[]> {
  const res = await request.get<unknown>('/ai/work-pins', {
    params: { conversationId, userId },
  })
  return parsePinListResponse(res.data)
}

/** 当前会话下 message-level 等工作图钉列表：GET /api/ai/conversations/{conversationId}/pins?userId= */
export async function listConversationPins(conversationId: number, userId: number): Promise<Pin[]> {
  return getPinsWithFallback(conversationId, userId)
}

/** 获取单个图钉详情 */
export async function getPin(pinId: number, userId: string): Promise<Pin> {
  const res = await request.get<Pin>(`/ai/work-pins/${pinId}`, {
    params: { userId },
  })
  return res.data
}

/** 删除图钉 */
export async function deletePin(pinId: number, userId: string): Promise<void> {
  await request.delete(`/ai/work-pins/${pinId}`, {
    params: { userId },
  })
}

/** 图钉升级为笔记 */
export async function promotePinToNote(pinId: number): Promise<WorkNote> {
  const res = await request.post<WorkNote>(`/ai/work-pins/${pinId}/promote-to-note`)
  return res.data
}

/** ========== 工作笔记 API ========== */

/** 创建笔记 */
export async function createNote(data: CreateNoteRequest): Promise<WorkNote> {
  const res = await request.post<WorkNote>('/ai/work-notes', data)
  return res.data
}

/** 获取笔记列表（历史：query 方式，优先不再使用） */
export async function listNotes(conversationId: string, userId: string): Promise<WorkNote[]> {
  const res = await request.get<unknown>('/ai/work-notes', {
    params: { conversationId, userId },
  })
  return parseWorkNoteListResponse(res.data)
}

/** 当前会话下 message-level 等工作笔记列表：GET /api/ai/conversations/{conversationId}/notes?userId= */
export async function listConversationNotes(conversationId: number, userId: number): Promise<WorkNote[]> {
  return getNotesWithFallback(conversationId, userId)
}

/** 获取单个笔记详情 */
export async function getNote(noteId: number, userId: string): Promise<WorkNote> {
  const res = await request.get<WorkNote>(`/ai/work-notes/${noteId}`, {
    params: { userId },
  })
  return res.data
}

/** 更新笔记 */
export async function updateNote(noteId: number, userId: string, data: UpdateNoteRequest): Promise<WorkNote> {
  const res = await request.put<WorkNote>(`/ai/work-notes/${noteId}`, data, {
    params: { userId },
  })
  return res.data
}

/** 删除笔记 */
export async function deleteNote(noteId: number, userId: string): Promise<void> {
  await request.delete(`/ai/work-notes/${noteId}`, {
    params: { userId },
  })
}
