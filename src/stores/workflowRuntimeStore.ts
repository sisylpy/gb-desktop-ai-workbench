import { defineStore } from 'pinia'
import type {
  WorkflowRunCreateResult,
  WorkflowRunRecordDetail,
} from '@/types/advisor'
import type { WorkflowCatalogItem } from '@/types/workflow'

/** 跨路由保留：工作流中心「执行现场」最近一次运行快照（内存 Pinia，非 localStorage） */
export type WorkflowHubRuntimeSnapshot = {
  workflowRunId?: number
  runId?: string | number
  conversationId?: string | number
  workflowId: number
  workflowCode?: string
  workflowName: string
  /** 最新已知状态：POST 后由 GET workflow-run 刷新覆盖为主 */
  status: string
  resultSummary?: string
  errorMessage?: string
  finishedAt?: string
  answerPreview?: string
  updatedAt: number
  /** 至少成功拉取过一次 GET /workflow-runs/{id} */
  workflowGetSyncedAt?: number
}

export function workflowHubNeedsAutoRefresh(s: WorkflowHubRuntimeSnapshot): boolean {
  const st = (s.status ?? '').trim().toUpperCase()
  if (st === 'RUNNING' || st === 'PENDING' || st === 'QUEUED' || st === 'IN_PROGRESS') return true
  if (st === 'COMPLETED') {
    return (s.resultSummary ?? '').trim().length === 0
  }
  if (st === 'FAILED' || st === 'ERROR') {
    return (
      (s.resultSummary ?? '').trim().length === 0 &&
      (s.errorMessage ?? '').trim().length === 0
    )
  }
  return true
}

export const useWorkflowRuntimeStore = defineStore('workflowRuntime', {
  state: () => ({
    snapshot: null as WorkflowHubRuntimeSnapshot | null,
  }),
  actions: {
    clearSnapshot(): void {
      this.snapshot = null
    },

    initializeFromPost(w: WorkflowCatalogItem, res: WorkflowRunCreateResult): void {
      this.snapshot = {
        workflowRunId: res.workflowRunId,
        runId: res.runId,
        conversationId: res.conversationId,
        workflowId: w.workflowId,
        workflowCode: (w.code ?? '').trim() || undefined,
        workflowName: w.name,
        status: res.status,
        updatedAt: Date.now(),
      }
    },

    patchAfterSuccessfulWorkflowFetch(detail: WorkflowRunRecordDetail): void {
      const sn = this.snapshot
      if (!sn) return
      const wid = detail.workflowRunId
      if (wid != null) sn.workflowRunId = wid
      const rid = detail.runId
      if (rid != null) sn.runId = rid
      const st = detail.status
      if (st !== undefined && String(st).trim() !== '') sn.status = String(st).trim()

      const sum = detail.resultSummary
      if (sum !== undefined) sn.resultSummary = sum === '' ? '' : sum

      const fat = detail.finishedAt
      if (fat !== undefined) sn.finishedAt = fat === '' ? '' : fat

      const err = detail.errorMessage
      if (err !== undefined) sn.errorMessage = err === '' ? '' : err

      sn.workflowGetSyncedAt = Date.now()
      sn.updatedAt = Date.now()
    },

    patchAfterAiRunAnswerPreview(answerPreview: string): void {
      const sn = this.snapshot
      if (!sn) return
      sn.answerPreview = answerPreview
      sn.updatedAt = Date.now()
    },
  },
})
