export interface AgentStepEvent {
  event:
    | 'run_started'
    | 'agent_started'
    | 'agent_finished'
    | 'tool_started'
    | 'tool_finished'
    | 'agent_observation'
    | 'review_started'
    | 'review_finished'
    | 'export_started'
    | 'export_finished'
    | 'run_finished'
    | 'error'

  runId: number
  agent?: string
  tool?: string
  displayText: string
  status: 'pending' | 'running' | 'success' | 'failed' | 'cancelled'
  timestamp: string
}
