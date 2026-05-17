export interface CreateReportRequest {
  reportType: string
  orgScope?: Record<string, unknown>
  timeRange?: Record<string, unknown>
  format?: string
  includeAiSummary?: boolean
  includeCharts?: boolean
  includeDetails?: boolean
}

export interface ReportRecord {
  id: number
  name: string
  type: string
  status: string
  createdAt: string
}
