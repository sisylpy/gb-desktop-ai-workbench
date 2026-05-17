import { request } from '@/api/request'

/** 消息图钉响应 */
export interface MessagePinResponse {
  code: number
  data: {
    pinned: boolean
    pinId: number | null
    duplicated?: boolean
  }
}

/** 添加消息图钉 */
export function pinMessage(messageId: number, userId: number): Promise<MessagePinResponse> {
  return request
    .post<MessagePinResponse>(`/ai/messages/${messageId}/pin`, null, {
      params: { userId },
    })
    .then((res) => res.data)
}

/** 取消消息图钉 */
export function unpinMessage(messageId: number, userId: number): Promise<MessagePinResponse> {
  return request
    .delete<MessagePinResponse>(`/ai/messages/${messageId}/pin`, {
      params: { userId },
    })
    .then((res) => res.data)
}
