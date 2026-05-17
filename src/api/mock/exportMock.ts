import type { ExportRecord } from '@/types/export'

const records: ExportRecord[] = [
  {
    id: 1,
    fileName: '5月经营月报.pdf',
    fileType: 'PDF',
    businessType: '经营报表',
    creator: '系统',
    createdAt: new Date().toISOString(),
    fileSize: 1_024_000,
    status: 'ready',
    downloadUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
  },
  {
    id: 2,
    fileName: '华北区采购明细.xlsx',
    fileType: 'EXCEL',
    businessType: '采购报表',
    creator: '张三',
    createdAt: new Date(Date.now() - 86_400_000).toISOString(),
    fileSize: 512_000,
    status: 'ready',
    downloadUrl:
      'https://file-examples.com/storage/fe1014c5b6c4c5d0a9f0e9d/2017/02/file_example_XLS_10.xls',
  },
]

export async function listExportRecords(_params?: Record<string, unknown>): Promise<ExportRecord[]> {
  return structuredClone(records)
}

export async function downloadExportRecord(
  recordId: number,
): Promise<{ url: string; fileName: string }> {
  const r = records.find((x) => x.id === recordId)
  if (!r?.downloadUrl) {
    throw new Error('Mock：未找到下载地址')
  }
  return { url: r.downloadUrl, fileName: r.fileName }
}

export async function previewExportRecord(
  recordId: number,
): Promise<{ url: string }> {
  const r = records.find((x) => x.id === recordId)
  if (!r?.downloadUrl) throw new Error('Mock：无预览')
  return { url: r.downloadUrl }
}

export async function deleteExportRecord(recordId: number): Promise<void> {
  const i = records.findIndex((x) => x.id === recordId)
  if (i >= 0) records.splice(i, 1)
}
