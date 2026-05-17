# Electron 桌面端开发 TODO

## 一、第一阶段：基础骨架

- [x] Electron + Vue3 + Vite + TypeScript
- [x] Pinia
- [x] Vue Router
- [x] Element Plus
- [x] MainLayout 左侧导航
- [x] DashboardView
- [x] AiChatView
- [x] BusinessView
- [x] ReportView
- [x] MarketingView
- [x] OfficeView
- [x] KnowledgeView
- [x] TaskView
- [x] ExportCenterView
- [x] SettingsView
- [x] Mock API
- [x] Mock SSE
- [x] Electron 下载 IPC
- [x] vue-tsc 通过
- [x] vite build 通过
- [x] 第一轮 Mock 体验收口：对话自动滚到底、Mock 附件卡片、任务详情抽屉
- [x] `docs/FRONTEND_TEST_REPORT.md` 补充本机 Electron 实机步骤与构建复验记录

## 二、第二阶段：前后端接口对接

- [x] 配置真实后端 baseURL（`.env` / `.env.example`，`VITE_API_BASE` 收口）
- [ ] 对接登录态 / token / session（仍未接 `Authorization`）
- [x] 对接 **`POST /ai/runs`**（真实：`userId`、`departmentId`、`distributerId`、`message`；见 `aiApi.ts`、`sessionStore`）
- [x] 对接 SSE：**`GET /ai/runs/{runId}/events`**（扁平 `event` 信封，已替换旧 `/sse`）
- [ ] 本轮**不做**：报表 / 营销 / 导出 / 任务 / 知识库真实接口（仍为 Mock 或占位）
- [ ] 对接 GET /api/ai/export/list（后续）
- [ ] 对接 GET /api/ai/export/download/{exportRecordId}（后续）
- [ ] 对接任务列表接口（后续）
- [ ] 对接报表生成接口（后续）

### 联调前确认项

- [ ] 后端确认 baseURL（与 `VITE_API_BASE` 一致，避免 `/api/api`）
- [ ] 后端确认鉴权方式
- [x] 后端确认创建 AI Run 路径 **`POST .../ai/runs`**（与当前前端一致）
- [x] 后端确认 SSE 路径 **`GET .../ai/runs/{runId}/events`**（与当前前端一致）
- [x] 后端确认 SSE 为**扁平** JSON（`event` 字段），`answer_delta` 含流式片段与 `data.costDiagnosis`
- [ ] 后端确认导出文件下载接口（后续）
- [ ] 后端确认任务接口（后续）
- [ ] 后端确认报表接口（后续）

## 三、第三阶段：真实 SSE 验证

- [ ] run_started（待与后端实机勾选）
- [ ] agent_started
- [ ] agent_finished
- [ ] tool_started
- [ ] tool_finished
- [ ] agent_observation（可选）
- [ ] review_started
- [ ] review_finished
- [ ] answer_delta（正文流式 + `costDiagnosis`）
- [ ] run_finished
- [ ] error

> 说明：上表为**联调验收清单**；前端已按 `docs/API_INTEGRATION.md` 解析扁平 `event`（含 `answer_delta`）。

## 四、第四阶段：桌面端能力

- [ ] 下载文件真实可用
- [ ] 打开本地文件
- [ ] 在文件夹中显示
- [ ] 下载完成通知
- [ ] 下载失败提示
- [ ] 文件名冲突处理
- [ ] 大文件下载进度

## 五、第五阶段：体验优化

- [x] AI 对话滚动到底部
- [x] 停止生成按钮（**非 Mock** 时调用 `POST .../stop`，见 `chatStore.abortStream`）
- [ ] 重新生成按钮
- [ ] Agent 执行失败提示
- [ ] 空状态页面
- [ ] 加载骨架屏
- [ ] 全局错误提示
- [ ] 网络断开提示

## 六、变更记录

后续每次修改前端代码，请在本节**追加**一段（保持时间倒序或正序均可，团队约定一种即可）：

- **日期**：
- **修改内容**：
- **影响范围**：

### 已记录

| 日期 | 修改内容 | 影响范围 |
|------|----------|----------|
| 2026-05-09 | 新增本 TODO 文档；新增 `API_INTEGRATION.md`、`README.md`；第一阶段骨架项全部勾选 | docs、根目录 |
| 2026-05-09 | `API_INTEGRATION.md` 补充路径收口原则；第二阶段补充「联调前确认项」 | docs |
| 2026-05-09 | 第一轮 Mock/桌面基础测试报告：`docs/FRONTEND_TEST_REPORT.md`（构建通过 + 代码走查；实机 Electron 待补测） | docs |
| 2026-05-09 | AI 对话自动滚到底、Mock SSE 推送附件、`TaskDetailDrawer` 任务详情 | `AiChatView`、`sse.ts`、`chatStore`、`TaskView` |
| 2026-05-09 | **AI 第一轮真实联调（成本）**：`VITE_SESSION_*`、`POST /ai/runs`、SSE `/events` 扁平 `event`、`answer_delta`+`costDiagnosis` 卡片、`stop`、`axios` 120s；`.env.example`；文档更新 | `sessionStore`、`aiApi`、`sse`、`chatStore`、`CostDiagnosisCard`、`SettingsView`、docs |
