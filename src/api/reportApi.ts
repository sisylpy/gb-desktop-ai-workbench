import type { CreateReportRequest, ReportRecord } from '@/types/report'
import { useMock } from './config'
import { request } from './request'
import * as mock from './mock/reportMock'

export async function createReport(data: CreateReportRequest): Promise<{ reportId: number }> {
  if (useMock) return mock.createReport(data)
  const res = await request.post<{ reportId: number }>('/reports', data)
  return res.data
}

export async function previewReport(reportId: number): Promise<{ url: string }> {
  if (useMock) return mock.previewReport(reportId)
  const res = await request.get<{ url: string }>(`/reports/${reportId}/preview`)
  return res.data
}

export async function exportReport(reportId: number, format: string): Promise<{ url: string }> {
  if (useMock) return mock.exportReport(reportId, format)
  const res = await request.post<{ url: string }>(`/reports/${reportId}/export`, { format })
  return res.data
}

export async function listReportHistory(): Promise<ReportRecord[]> {
  if (useMock) return mock.listReportHistory()
  const res = await request.get<ReportRecord[]>('/reports/history')
  return res.data
}
