<template>
  <el-card shadow="never" class="att">
    <div class="row">
      <el-tag size="small" type="info">{{ attachment.type }}</el-tag>
      <div class="name">{{ attachment.name }}</div>
    </div>
    <div class="actions">
      <el-button v-if="attachment.url" link type="primary" size="small" @click="open(attachment.url)">
        打开链接
      </el-button>
    </div>
  </el-card>
</template>

<script setup lang="ts">
import type { AiAttachment } from '@/types/ai'

defineProps<{ attachment: AiAttachment }>()

function open(url: string) {
  window.open(url, '_blank')
}
</script>

<style scoped>
.att {
  border: 1px dashed #d1d5db;
}
.row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.name {
  font-weight: 600;
}
.actions {
  margin-top: 8px;
}
</style>
