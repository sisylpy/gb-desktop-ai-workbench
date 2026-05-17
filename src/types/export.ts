export interface ExportRecord {
  id: number
  fileName: string
  fileType: 'PDF' | 'EXCEL' | 'WORD' | 'PPT' | 'HTML'
  businessType: string
  creator: string
  createdAt: string
  fileSize: number
  status: 'pending' | 'ready' | 'failed'
  previewUrl?: string
  downloadUrl?: string
}
