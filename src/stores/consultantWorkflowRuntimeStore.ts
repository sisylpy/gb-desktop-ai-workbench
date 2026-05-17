import { defineStore } from 'pinia'
import type {
  AdvisorWorkflowBinding,
  AdvisorWorkflowRunItem,
  WorkflowRunCreateResult,
  WorkflowRunRecordDetail,
} from '@/types/advisor'

function hasBridgedWorkflowAiRun(runId?: string | number | null): boolean {
  if (runId == null) return false
  if (typeof runId === 'number') return Number.isFinite(runId)
  return String(runId).trim().length > 0
}

/** 顾问页内（右侧/推荐）发起的 workflow run，与工作流中心的 workflowRuntimeStore 隔离 */
export type ConsultantWorkflowRuntimeSnapshot = {
  advisorId: number
  workflowId: number
  workflowCode?: string
  workflowName: string
  workflowRunId?: number
  runId?: string | number
  conversationId?: string | number
  status: string
  resultSummary?: string
  errorMessage?: string
  finishedAt?: string
  answerPreview?: string
  updatedAt: number
  /** 至少成功拉取过一次 GET /workflow-runs/{id} */
  workflowGetSyncedAt?: number
}

export function consultantWorkflowNeedsAutoRefresh(
  s: ConsultantWorkflowRuntimeSnapshot,
): boolean {
  const st = (s.status ?? '').trim().toUpperCase()
  if (st === 'RUNNING' || st === 'PENDING' || st === 'QUEUED' || st === 'IN_PROGRESS')
    return true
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

export const useConsultantWorkflowRuntimeStore = defineStore('consultantWorkflowRuntime', {
  state: (): { snapshotsByAdvisorId: Partial<Record<number, ConsultantWorkflowRuntimeSnapshot>> } => ({
    snapshotsByAdvisorId: {},
  }),

  getters: {
    snapshotForAdvisor:
      (state) =>
      (advisorId: number): ConsultantWorkflowRuntimeSnapshot | undefined =>
        state.snapshotsByAdvisorId[advisorId],
  },

  actions: {
    clearForAdvisor(advisorId: number): void {
      delete this.snapshotsByAdvisorId[advisorId]
    },

    initializeFromPost(
      advisorId: number,
      w: AdvisorWorkflowBinding,
      res: WorkflowRunCreateResult,
    ): void {
      this.snapshotsByAdvisorId[advisorId] = {
        advisorId,
        workflowId: w.workflowId,
        workflowName: w.name,
        workflowRunId: res.workflowRunId,
        runId: res.runId,
        conversationId: res.conversationId,
        status: res.status,
        updatedAt: Date.now(),
      }
    },

    patchAfterSuccessfulWorkflowFetch(
      advisorId: number,
      detail: WorkflowRunRecordDetail,
    ): void {
      const sn = this.snapshotsByAdvisorId[advisorId]
      if (!sn) return
      const wid = detail.workflowRunId
      if (wid != null) sn.workflowRunId = wid
      const rid = detail.runId
      if (rid != null) sn.runId = rid
      const st = detail.status
      if (st !== undefined && String(st).trim() !== '') sn.status = String(st).trim()

      const sum = detail.resultSummary
      if (sum !== undefined) sn.resultSummary = sum

      const fat = detail.finishedAt
      if (fat !== undefined) sn.finishedAt = fat

      const err = detail.errorMessage
      if (err !== undefined) sn.errorMessage = err

      if (detail.conversationId !== undefined) sn.conversationId = detail.conversationId

      sn.workflowGetSyncedAt = Date.now()
      sn.updatedAt = Date.now()
    },

    patchAfterAiRunAnswerPreview(advisorId: number, answerPreview: string): void {
      const sn = this.snapshotsByAdvisorId[advisorId]
      if (!sn) return
      sn.answerPreview = answerPreview
      sn.updatedAt = Date.now()
    },

    /**
     * 右侧「最近运行」点击后再拉 GET workflow-runs + 可选 ai/runs，整块写入当前 advisor 的运行时缓存。
     */
    restoreFromRecentRunFetch(
      currentAdvisorId: number,
      listRow: AdvisorWorkflowRunItem,
      wfDetail: WorkflowRunRecordDetail,
      answerPreviewFromAi?: string,
    ): void {
      const wid =
        wfDetail.workflowId ??
        listRow.workflowId ??
        /* 列表亦无 id 时使用 0，仅占位，名称仍可读 */
        0

      const wname =
        (wfDetail.workflowName ?? '').trim() ||
        (listRow.workflowName ?? '').trim() ||
        '工作流'

      const st =
        wfDetail.status != null && String(wfDetail.status).trim() !== ''
          ? String(wfDetail.status).trim()
          : listRow.status

      const wfRunId = wfDetail.workflowRunId ?? listRow.workflowRunId

      const sum =
        wfDetail.resultSummary !== undefined ? wfDetail.resultSummary : listRow.resultSummary

      const err =
        wfDetail.errorMessage !== undefined ? wfDetail.errorMessage : listRow.errorMessage

      const answerPreviewResolved = !hasBridgedWorkflowAiRun(wfDetail.runId)
        ? ''
        : (answerPreviewFromAi ?? '').trim()

      this.snapshotsByAdvisorId[currentAdvisorId] = {
        advisorId: currentAdvisorId,
        workflowId: wid,
        workflowCode: wfDetail.workflowCode ?? listRow.workflowCode,
        workflowName: wname,
        workflowRunId: wfRunId,
        runId: wfDetail.runId,
        conversationId: wfDetail.conversationId,
        status: st,
        resultSummary: sum,
        errorMessage: err,
        finishedAt: wfDetail.finishedAt,
        answerPreview: answerPreviewResolved,
        updatedAt: Date.now(),
        workflowGetSyncedAt: Date.now(),
      }
    },
  },
})
