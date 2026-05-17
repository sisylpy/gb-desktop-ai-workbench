import type { ExportRecord } from '@/types/export'
import { useMock } from '@/api/config'
import { request } from '@/api/request'
import * as mock from '@/api/mock/exportMock'

export async function listExportRecords(params?: Record<string, unknown>): Promise<ExportRecord[]> {
  if (useMock) return mock.listExportRecords(params)
  const res = await request.get<ExportRecord[]>('/exports', { params })
  return res.data
}

export async function downloadExportRecord(recordId: number): Promise<{ url: string; fileName: string }> {
  if (useMock) return mock.downloadExportRecord(recordId)
  const res = await request.get<{ url: string; fileName: string }>(`/exports/${recordId}/download`)
  return res.data
}

export async function previewExportRecord(recordId: number): Promise<{ url: string }> {
  if (useMock) return mock.previewExportRecord(recordId)
  const res = await request.get<{ url: string }>(`/exports/${recordId}/preview`)
  return res.data
}

export async function deleteExportRecord(recordId: number): Promise<void> {
  if (useMock) return mock.deleteExportRecord(recordId)
  await request.delete(`/exports/${recordId}`)
}
