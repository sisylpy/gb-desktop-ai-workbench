<template>
  <el-card shadow="never" class="preview">
    <template #header>
      <div class="head">
        <span>报表预览</span>
        <el-button size="small" type="primary" text @click="$emit('open')">全屏预览</el-button>
      </div>
    </template>
    <div v-if="url" class="frame">
      <iframe class="iframe" :src="url" title="preview" />
    </div>
    <div v-else class="empty muted">选择历史记录或生成预览后，将在这里展示。</div>
  </el-card>
</template>

<script setup lang="ts">
defineProps<{ url?: string }>()
defineEmits<{ open: [] }>()
</script>

<style scoped>
.preview {
  height: 520px;
}
.head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.frame {
  height: 440px;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  overflow: hidden;
  background: #fff;
}
.iframe {
  width: 100%;
  height: 100%;
  border: none;
}
.empty {
  padding: 24px 8px;
}
</style>
