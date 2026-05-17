<template>
  <el-table v-loading="loading" :data="records" border height="520" style="width: 100%">
    <el-table-column prop="fileName" label="文件名" min-width="200" show-overflow-tooltip />
    <el-table-column prop="fileType" label="类型" width="90" />
    <el-table-column prop="businessType" label="业务" width="120" />
    <el-table-column prop="creator" label="创建人" width="100" />
    <el-table-column label="创建时间" min-width="170">
      <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
    </el-table-column>
    <el-table-column label="大小" width="100">
      <template #default="{ row }">{{ formatFileSize(row.fileSize) }}</template>
    </el-table-column>
    <el-table-column prop="status" label="状态" width="100" />
    <el-table-column label="操作" width="240" fixed="right">
      <template #default="{ row }">
        <el-button link type="primary" @click="$emit('download', row)">下载</el-button>
        <el-button link @click="$emit('preview', row)">预览</el-button>
        <el-button link type="danger" @click="$emit('remove', row)">删除</el-button>
      </template>
    </el-table-column>
  </el-table>
</template>

<script setup lang="ts">
import type { ExportRecord } from '@/types/export'
import { formatDateTime } from '@/utils/format'
import { formatFileSize } from '@/utils/file'

defineProps<{ records: ExportRecord[]; loading?: boolean }>()
defineEmits<{
  download: [row: ExportRecord]
  preview: [row: ExportRecord]
  remove: [row: ExportRecord]
}>()
</script>
