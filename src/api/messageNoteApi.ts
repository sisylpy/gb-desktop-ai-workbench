import { request } from '@/api/request'

/** POST /api/ai/messages/{messageId}/note 响应体（扁平；也可能包在 { code, data } 内） */
export interface MessageNoteSavePayload {
  noted: boolean
  noteId: number | null
  duplicated?: boolean
}

function unwrapNoteSaveBody(
  body: MessageNoteSavePayload | { code?: number; data?: MessageNoteSavePayload },
): MessageNoteSavePayload | null {
  if (!body || typeof body !== 'object') return null
  const b = body as { code?: number; data?: MessageNoteSavePayload } & MessageNoteSavePayload
  if (b.data != null && typeof b.data === 'object' && ('noted' in b.data || 'noteId' in b.data)) {
    return b.data
  }
  if ('noted' in b || 'noteId' in b || 'duplicated' in b) {
    const rawNoted = b.noted as unknown
    const noted =
      rawNoted === true ||
      rawNoted === 1 ||
      b.duplicated === true ||
      (typeof rawNoted === 'string' && rawNoted.toLowerCase() === 'true')
    const rawId = b.noteId as unknown
    const noteId =
      rawId != null &&
      rawId !== '' &&
      Number.isFinite(Number(rawId))
        ? Number(rawId)
        : null
    return {
      noted,
      noteId,
      duplicated: b.duplicated,
    }
  }
  return null
}

export function saveNoteFromMessage(
  messageId: number,
  userId: number,
): Promise<MessageNoteSavePayload | null> {
  return request
    .post<MessageNoteSavePayload | { code: number; data: MessageNoteSavePayload }>(
      `/ai/messages/${messageId}/note`,
      null,
      {
        params: { userId },
      },
    )
    .then((res) => unwrapNoteSaveBody(res.data))
}
