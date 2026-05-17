<template>
  <div>
    <div class="page-title">导出中心</div>
    <el-card shadow="never">
      <div class="toolbar">
        <el-button type="primary" @click="reload">刷新列表</el-button>
        <span class="muted">下载走 Electron 主进程：可选择保存路径并接收完成通知。</span>
      </div>
      <ExportRecordTable
        style="margin-top: 12px"
        :records="store.records"
        :loading="store.loading"
        @download="onDownload"
        @preview="onPreview"
        @remove="onRemove"
      />
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import ExportRecordTable from '@/components/export/ExportRecordTable.vue'
import { useExportStore } from '@/stores/exportStore'
import type { ExportRecord } from '@/types/export'
import { deleteExportRecord, downloadExportRecord, previewExportRecord } from '@/api/exportApi'

const store = useExportStore()

onMounted(() => reload())

async function reload() {
  await store.load()
}

async function onDownload(row: ExportRecord) {
  try {
    const { url, fileName } = await downloadExportRecord(row.id)
    const api = window.electronAPI
    if (!api) {
      window.open(url, '_blank')
      ElMessage.warning('非 Electron 环境：已尝试浏览器打开链接')
      return
    }
    const r = await api.downloadFile({ url, fileName })
    if ('canceled' in r && r.canceled) {
      ElMessage.info('已取消保存')
      return
    }
    if ('error' in r && r.error) {
      ElMessage.error(r.error)
      return
    }
    if ('path' in r) ElMessage.success(`已保存：${r.path}`)
  } catch (e) {
    ElMessage.error(e instanceof Error ? e.message : String(e))
  }
}

async function onPreview(row: ExportRecord) {
  try {
    const { url } = await previewExportRecord(row.id)
    window.open(url, '_blank')
  } catch {
    ElMessage.warning('无预览链接')
  }
}

async function onRemove(row: ExportRecord) {
  await ElMessageBox.confirm(`确认删除「${row.fileName}」？`, '提示', { type: 'warning' })
  await deleteExportRecord(row.id)
  store.removeLocal(row.id)
  ElMessage.success('已删除（Mock 列表已更新）')
}
</script>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
</style>
