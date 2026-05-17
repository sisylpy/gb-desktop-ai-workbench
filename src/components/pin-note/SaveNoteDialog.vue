<template>
  <el-dialog
    v-model="visible"
    title="保存为工作笔记"
    width="560px"
    :close-on-click-modal="false"
    @closed="onClosed"
  >
    <el-form label-position="top">
      <el-form-item label="笔记标题">
        <el-input v-model="title" placeholder="输入笔记标题" maxlength="200" show-word-limit />
      </el-form-item>
      <el-form-item label="笔记内容">
        <el-input
          v-model="content"
          type="textarea"
          :rows="8"
          placeholder="输入笔记内容（支持 Markdown）"
        />
      </el-form-item>
      <el-form-item v-if="sourceInfo" label="来源信息">
        <div class="source-info">
          <el-tag size="small" type="info">{{ sourceInfo.type }}</el-tag>
          <span class="source-text">{{ sourceInfo.text }}</span>
        </div>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="loading" :disabled="!title.trim()" @click="handleSave">
        保存笔记
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import type { SourceSnapshot } from '@/types/pinNote'

const props = defineProps<{
  modelValue: boolean
  initialTitle?: string
  initialContent?: string
  source?: SourceSnapshot | null
  fromPinId?: number
}>()

const emit = defineEmits<{
  'update:modelValue': [val: boolean]
  save: [title: string, content: string, source: SourceSnapshot | null | undefined, fromPinId: number | undefined]
}>()

const visible = ref(props.modelValue)
const title = ref(props.initialTitle || '')
const content = ref(props.initialContent || '')
const loading = ref(false)

watch(() => props.modelValue, (val) => {
  visible.value = val
})

watch(visible, (val) => {
  emit('update:modelValue', val)
})

watch(() => props.initialTitle, (val) => {
  title.value = val || ''
})

watch(() => props.initialContent, (val) => {
  content.value = val || ''
})

const sourceInfo = computed(() => {
  if (!props.source) return null
  const typeMap: Record<string, string> = {
    RUN: 'Run 来源',
    MESSAGE: '消息来源',
    SELECTION: '选中文本',
  }
  return {
    type: typeMap[props.source.sourceType] || props.source.sourceType,
    text: props.source.sourceAnswerPreview.slice(0, 60) + (props.source.sourceAnswerPreview.length > 60 ? '...' : ''),
  }
})

function handleSave() {
  if (!title.value.trim()) return
  loading.value = true
  emit('save', title.value, content.value, props.source ?? null, props.fromPinId)
}

function onClosed() {
  loading.value = false
}

import { computed } from 'vue'
</script>

<style scoped>
.source-info {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 12px;
  background: #f9fafb;
  border-radius: 6px;
  font-size: 12px;
}
.source-text {
  flex: 1;
  color: #6b7280;
  line-height: 1.4;
  word-break: break-all;
}
</style>
