<template>
  <div>
    <div class="page-title">设置</div>
    <el-card shadow="never">
      <el-descriptions title="应用信息" :column="1" border>
        <el-descriptions-item label="版本">0.1.0</el-descriptions-item>
        <el-descriptions-item label="Mock 开关">
          <el-tag :type="useMockFlag ? 'info' : 'success'">{{ mockLabel }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="API Base">
          <code>{{ apiBase }}</code>
        </el-descriptions-item>
        <el-descriptions-item v-if="!useMockFlag" label="联调 URL（应与 Network 一致）">
          <div class="url-block">
            <div><strong>POST</strong> <code>{{ createRunUrl }}</code></div>
            <div><strong>SSE</strong> <code>{{ eventsSampleUrl }}</code></div>
          </div>
        </el-descriptions-item>
      </el-descriptions>

      <el-alert
        v-if="badDoubleApi"
        type="error"
        :closable="false"
        show-icon
        title="VITE_API_BASE 疑似重复 /api（将出现 /api/api/…）"
        description="请设为 http://host:port/api 单层 /api，不要在代码路径里再叠一层 api。"
        style="margin-bottom: 12px"
      />
      <el-alert
        v-if="!useMockFlag"
        type="info"
        :closable="false"
        show-icon
        title="修改 .env 后请务必重启 dev（npm run dev），Vite 不会热更新环境变量。"
      />

      <el-divider content-position="left">联调会话（来自 .env）</el-divider>
      <el-descriptions :column="1" border>
        <el-descriptions-item label="VITE_SESSION_USER_ID">{{ session.userId }}</el-descriptions-item>
        <el-descriptions-item label="VITE_SESSION_DEPARTMENT_ID">{{ session.departmentId }}</el-descriptions-item>
        <el-descriptions-item label="VITE_SESSION_DISTRIBUTER_ID">{{ session.distributerId }}</el-descriptions-item>
        <el-descriptions-item label="VITE_SESSION_AI_SCOPE_MODE（可选）">
          {{ session.scopeMode ?? '（未设置，由服务端按 departmentId / distributerId 推断 STORE / GROUP）' }}
        </el-descriptions-item>
        <el-descriptions-item v-if="!useMockFlag" label="AI 创建 Run">
          <el-tag :type="session.hasRealAiContext ? 'success' : 'danger'">
            {{ session.hasRealAiContext ? '已满足建会话条件（部门或分销商至少其一非 0）' : '请至少配置一项：部门 ID（单店）或分销商 ID（集团）' }}
          </el-tag>
        </el-descriptions-item>
      </el-descriptions>

      <el-divider />
      <div class="muted">
        第四阶段将在此补充：托盘、自动更新检查、日志与诊断信息入口等。
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import {
  apiBase,
  useMock,
  resolvedAiRunCreateUrl,
  resolvedAiRunEventsUrlPlaceholder,
  hasSuspiciousDoubleApiPrefix,
} from '@/api/config'
import { useSessionStore } from '@/stores/sessionStore'

const session = useSessionStore()
const useMockFlag = useMock
const mockLabel = useMock ? 'true（Mock）' : 'false（真实 API）'

const createRunUrl = resolvedAiRunCreateUrl()
const eventsSampleUrl = resolvedAiRunEventsUrlPlaceholder()
const badDoubleApi = hasSuspiciousDoubleApiPrefix()
</script>

<style scoped>
.url-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
}
.url-block code {
  word-break: break-all;
}
code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New',
    monospace;
  font-size: 12px;
}
.muted {
  color: #6b7280;
  font-size: 13px;
}
</style>
