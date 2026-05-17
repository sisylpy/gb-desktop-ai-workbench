<template>
  <div class="input-box">
    <div v-if="!compact" class="toolbar">
      <el-select
        :model-value="modelValue"
        size="small"
        style="width: 160px"
        @change="onWorkspaceChange"
      >
        <el-option label="自动识别" value="AUTO_SCAN" />
        <el-option label="经营分析" value="BUSINESS_CHAT" />
        <el-option label="报表生成" value="REPORT_GENERATION" />
        <el-option label="营销增长" value="MARKETING_GROWTH" />
        <el-option label="办公助手" value="OFFICE_ASSISTANT" />
        <el-option label="知识库问答" value="KNOWLEDGE_QA" />
        <el-option label="任务督办" value="TASK_MANAGEMENT" />
      </el-select>
      <el-button size="small" @click="emit('quick', '帮我看本月成本')">本月成本</el-button>
      <el-button size="small" @click="emit('quick', '生成本月经营月报')">经营月报</el-button>
      <el-button size="small" @click="emit('quick', '查询报损制度')">报损制度</el-button>
    </div>
    <el-input
      v-model="text"
      type="textarea"
      :rows="3"
      :placeholder="placeholderText"
      @keydown.enter.exact.prevent="send"
    />
    <div class="footer">
      <div class="left muted">Enter 发送</div>
      <div class="right">
        <el-button v-if="busy" @click="emit('stop')">停止</el-button>
        <el-button type="primary" :loading="busy" :disabled="!text.trim()" @click="send">发送</el-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { AiWorkspaceMode } from '@/types/ai'

const props = withDefaults(
  defineProps<{
    busy: boolean
    modelValue: AiWorkspaceMode
    /** 精简模式：隐藏工作区模式与快捷按钮（业务顾问工作台） */
    compact?: boolean
    placeholder?: string
  }>(),
  {
    compact: false,
    placeholder: '',
  },
)

const emit = defineEmits<{
  send: [text: string]
  stop: []
  quick: [text: string]
  'update:modelValue': [value: AiWorkspaceMode]
}>()

const text = ref('')

function onWorkspaceChange(v: AiWorkspaceMode) {
  emit('update:modelValue', v)
}

const placeholderText = computed(
  () => props.placeholder || '输入问题，或点击上方快捷指令…',
)

function send() {
  const t = text.value.trim()
  if (!t || props.busy) return
  emit('send', t)
  text.value = ''
}
</script>

<style scoped>
.input-box {
  border-top: 1px solid #e5e7eb;
  padding-top: 10px;
  background: #ffffff;
}
.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
  align-items: center;
}
.footer {
  margin-top: 8px;
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
}
.right {
  display: flex;
  gap: 8px;
}
</style>
