import type { CreateReportRequest, ReportRecord } from '@/types/report'

let nextId = 10

export async function createReport(_data: CreateReportRequest): Promise<{ reportId: number }> {
  nextId += 1
  return { reportId: nextId }
}

export async function previewReport(reportId: number): Promise<{ url: string }> {
  return {
    url: `https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf#report=${reportId}`,
  }
}

export async function exportReport(
  reportId: number,
  format: string,
): Promise<{ url: string }> {
  return {
    url: `https://file-examples.com/storage/fe1014c5b6c4c5d0a9f0e9d/2017/02/file_example_XLS_10.xls#${reportId}-${format}`,
  }
}

export async function listReportHistory(): Promise<ReportRecord[]> {
  return [
    { id: 1, name: '经营日报-华北', type: '经营日报', status: 'ready', createdAt: new Date().toISOString() },
    { id: 2, name: '采购周报', type: '采购报表', status: 'ready', createdAt: new Date().toISOString() },
  ]
}
