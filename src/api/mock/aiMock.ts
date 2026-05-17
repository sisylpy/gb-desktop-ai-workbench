import type {
  AiMessage,
  AiRunStartResult,
  CreateAiRunRequest,
  SendAiMessageRequest,
} from '@/types/ai'

let mockRunId = 1000
let mockServerConversationSeq = 88_000

export async function sendAiMessage(data: SendAiMessageRequest): Promise<AiMessage> {
  return {
    id: Date.now(),
    role: 'assistant',
    content: `（Mock）已收到：${data.userMessage}`,
    createdAt: new Date().toISOString(),
  }
}

/** Mock：模拟服务端首轮建会话并在响应带出 conversationId */
export async function createAiRun(data: CreateAiRunRequest): Promise<AiRunStartResult> {
  mockRunId += 1
  const conversationId = data.conversationId ?? ++mockServerConversationSeq
  return { runId: mockRunId, conversationId, status: 'STARTED' }
}

export async function stopAiRun(_runId: number): Promise<void> {
  /* mock */
}

export async function getAiRunDetail(runId: number): Promise<{ runId: number; status: string }> {
  return { runId, status: 'mock' }
}
