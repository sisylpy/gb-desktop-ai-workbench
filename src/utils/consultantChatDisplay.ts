import type { AiMessage } from '@/types/ai'

/** 与工作流卡片、SSE 占位区分：仅遮蔽「历史上的默认问候」这一种 */
export function consultantMessageExcludedFromInterpretFilter(m: AiMessage): boolean {
  if (m.consultantLocalMessagePurpose === 'workflow_explanation') return true
  if (m.consultantWorkflowResult != null) return true
  if (
    m.role === 'assistant' &&
    m.runId != null &&
    (Number.isFinite(Number(m.runId)) || String(m.runId).trim().length > 0) &&
    m.consultantAdvisorAiRun != null
  )
    return true
  return false
}

/**
 * D-Advisor-08：历史线程里残留的默认欢迎气泡，不再进入顾问「业务对话流」。
 * 与新线程不再插入欢迎语配合使用。
 */
export function isConsultantDefaultWelcomeMessage(m: AiMessage): boolean {
  if (consultantMessageExcludedFromInterpretFilter(m)) return false
  if (m.role !== 'assistant') return false
  if (m.consultantDefaultWelcome === true) return true
  const c = (m.content ?? '').trim()
  return (
    /^你好，我是.+。可以直接描述你的问题/.test(c) &&
    c.includes('工作流发起结构化任务')
  )
}

export function filterConsultantDisplayedMessages(messages: AiMessage[]): AiMessage[] {
  return messages.filter((m) => !isConsultantDefaultWelcomeMessage(m))
}
