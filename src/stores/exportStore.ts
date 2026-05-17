import { defineStore } from 'pinia'
import type { ExportRecord } from '@/types/export'
import { listExportRecords } from '@/api/exportApi'

export const useExportStore = defineStore('export', {
  state: () => ({
    records: [] as ExportRecord[],
    loading: false,
  }),
  actions: {
    async load() {
      this.loading = true
      try {
        this.records = await listExportRecords()
      } finally {
        this.loading = false
      }
    },
    removeLocal(id: number) {
      this.records = this.records.filter((r) => r.id !== id)
    },
  },
})
