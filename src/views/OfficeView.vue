<template>
  <div>
    <div class="page-title">办公助手</div>
    <el-container class="layout">
      <el-aside width="220px" class="aside">
        <div class="aside-head">文档类型</div>
        <el-menu default-active="notice">
          <el-menu-item index="notice">写通知</el-menu-item>
          <el-menu-item index="minutes">会议纪要</el-menu-item>
          <el-menu-item index="tour">巡店报告</el-menu-item>
          <el-menu-item index="summary">工作总结</el-menu-item>
        </el-menu>
      </el-aside>
      <el-main class="main">
        <el-card shadow="never">
          <template #header>输入要求</template>
          <el-input v-model="req" type="textarea" :rows="8" placeholder="描述场景、受众、要点…" />
          <div style="margin-top: 10px">
            <el-button type="primary" @click="gen">生成（Mock）</el-button>
            <el-button @click="exportPdf">导出 PDF（Mock）</el-button>
            <el-button @click="exportWord">导出 Word（Mock）</el-button>
          </div>
        </el-card>
      </el-main>
      <el-aside width="360px" class="aside2">
        <el-card shadow="never">
          <template #header>生成结果预览</template>
          <pre class="pre">{{ out || '等待生成…' }}</pre>
        </el-card>
      </el-aside>
    </el-container>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'

const req = ref('请生成一份门店五一营业时间调整通知。')
const out = ref('')

function gen() {
  out.value = `（Mock 输出）\n\n${req.value}\n\n—\n办公助手将在后端接通后输出正式稿件。`
  ElMessage.success('已生成 Mock 文本')
}

function exportPdf() {
  ElMessage.info('（Mock）导出 PDF：请接入导出中心/主进程下载')
}

function exportWord() {
  ElMessage.info('（Mock）导出 Word：请接入导出中心/主进程下载')
}
</script>

<style scoped>
.layout {
  align-items: stretch;
}
.aside {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  margin-right: 12px;
  overflow: hidden;
}
.aside-head {
  padding: 12px;
  font-weight: 800;
  border-bottom: 1px solid #e5e7eb;
}
.main {
  padding: 0;
  min-width: 0;
}
.aside2 {
  margin-left: 12px;
  background: transparent;
}
.pre {
  white-space: pre-wrap;
  margin: 0;
  line-height: 1.7;
}
</style>
