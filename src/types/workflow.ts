/** GET /api/ai/workflows 全局工作流目录 */

export type WorkflowCatalogItem = {
  workflowId: number
  code?: string
  name: string
  description?: string
  category?: string
  sortOrder?: number
  intentCode?: string
  pathCode?: string
  harnessEntryType?: string
  harnessPathKey?: string
}
