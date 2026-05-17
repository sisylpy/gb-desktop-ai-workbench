本文档描述**当前前端在关闭 Mock（`VITE_USE_MOCK=false`）时期望调用的 HTTP / SSE 形态**，便于与后端对齐。字段与枚举以 TypeScript 类型为准，源文件见文内路径。

**约定**

- `baseURL`：来自环境变量 `VITE_API_BASE`，默认 **`/api`**（见 `src/api/config.ts`）。axios 请求路径为**相对路径**，例如 `POST /ai/runs` 实际为 `{origin}{VITE_API_BASE}/ai/runs`。
- **路径命名**：下文「后端规划路径」与 `src/api/*.ts` 中当前写死的 path **可能不一致**；联调前请双方选定一套，并同步改 `aiApi.ts`、`sse.ts`、`exportApi.ts` 等。
- **收口原则**：最终**以前后端联调确认后的路径为准**；联调前**不要在多个地方散改路径**；所有真实接口路径统一从 **`src/api/*.ts`** 和 **`src/utils/sse.ts`** 收口。

---

## 1. 登录态 / 鉴权（占位）

**状态**：未接入。`src/api/request.ts` 仅创建 axios 实例，**无** Authorization 拦截器。

**建议对齐项**

- Cookie Session：浏览器/Electron 需允许跨域 Cookie/CORS，`EventSource` 已使用 `withCredentials: true`（见 `src/utils/sse.ts`）。
- Bearer Token：在 `request.interceptors.request` 中注入 `Authorization: Bearer <token>`；SSE 若无法用 `EventSource` 自定义头，可改为 **fetch + ReadableStream** 或 **query 参数短 token**（需后端同意）。

---

## 2. AI Run 创建接口

**前端调用**：`createAiRun`（`src/api/aiApi.ts`）

| 项 | 说明 |
|----|------|
| 方法 | `POST` |
| path | `/ai/runs`（与 `VITE_API_BASE` 拼接，如 `http://localhost:8090/api/ai/runs`） |

**`VITE_USE_MOCK=true`（Mock）** 见 `src/api/mock/aiMock.ts`：`createAiRun` 返回 `{ runId, conversationId, status }`，模拟首轮建会话。

**`VITE_USE_MOCK=false`（真实后端）** `POST /ai/runs` 请求体（与前端 `CreateAiRunRequest` / 后端约定一致）：

| 字段 | 必填 | 说明 |
|------|------|------|
| `userId` | 是 | 与会话归属校验一致 |
| `departmentId` / `distributerId` | 建会话用 | **至少一侧能推断 scope**；两者皆为 0 时后端无法建会话（400）；未传 `scopeMode` 时：`departmentId` 优先→`STORE`，否则有 `distributerId`→`GROUP` |
| `message` | 是 | 用户输入原文 |
| `conversationId` | **否（首轮可不传）** | 第二轮起传**上一轮响应中的**服务端主键（`gb_ai_conversation_id`）。**禁止**前端本地随机冒充 |
| `scopeMode` | 否 | `STORE` \| `GROUP`，与 `/ai/chat/conversation` 同源；**若同时带 departmentId 且语义须集团广角**，须显传 `GROUP` |

**响应体**：`AiRunStartResult`，与 `runId`、`status` 同级返回 `conversationId`（首轮后端建会话后在本次响应带回），兼容 `conversation_id`。前端将 `conversationId` 落在当前侧边栏会话条目的 `serverConversationId`，后续每条消息复用直至用户换会话窗口。

示例：

```json
{ "runId": 1770001, "conversationId": 88, "status": "STARTED" }
```

对应环境变量（`src/stores/sessionStore.ts`）：`VITE_SESSION_USER_ID`、`VITE_SESSION_DEPARTMENT_ID`、`VITE_SESSION_DISTRIBUTER_ID`（**至少一项非 0** 以满足建会话条件）、可选 `VITE_SESSION_AI_SCOPE_MODE`=`STORE`|`GROUP`。

**相关**

- `stopAiRun` → `POST /ai/runs/{runId}/stop`
- `getAiRunDetail` → `GET /ai/runs/{runId}`（**成本诊断请勿依赖** `answerPreview`；展示仅用 SSE `answer_delta.data.costDiagnosis`）

---

## 3. SSE / 事件流接口

**前端调用**：`connectAiSse(runId, handlers)`（`src/utils/sse.ts`），URL 收口函数 **`aiRunEventsUrl`**

| 项 | 说明 |
|----|------|
| 方法 | `GET` |
| 路径 | `{VITE_API_BASE}/ai/runs/{runId}/events` |
| 示例 | `http://localhost:8090/api/ai/runs/1/events` |

**传输格式（真实后端 · 扁平信封）**

- 使用标准 SSE：`data` 为 **JSON 字符串**。
- 解析后按顶层字段 **`event`** 分发（若使用命名 SSE `event:` 行且 body 内无 `event`，则回落为事件名）。

```json
{
  "event": "agent_started",
  "runId": 1,
  "timestamp": "...",
  "status": "running",
  "displayText": "...",
  "agent": "...",
  "tool": "...",
  "data": {}
}
```

**至少支持的事件**（时间轴/逻辑）：

`run_started` | `agent_started` | `agent_finished` | `tool_started` | `tool_finished` | `review_started` | `review_finished` | `answer_delta` | `run_finished` | `error`（及可选 `agent_observation` 等）

| `event` | 前端行为 |
|---------|----------|
| 时间线类（除下面特例） | 映射为 `AgentStepEvent`，右侧时间线展示 |
| `answer_delta` | **优先** `data.text`（及 `delta` / `chunk` / `content`），其次信封根上 `text`；**勿**仅靠 `displayText`。片段**追加**到助手正文；**仅当**存在 `data.costDiagnosis` 时更新成本诊断卡片（与 `permissionDenied` 互斥时由前端清掉卡片）；存在 **`data.permissionDenied`** 时在气泡内警告提示 |
| `run_finished` | 推入时间线并调用 **`onFinished`** |
| `error` | 推入失败步骤并 **`onError`** |

**流式正文（`answer_delta`）**

- 可多次发送；正文优先取 `data` 内字段，其次根 `text`；`displayText` 仅作最后兜底（避免气泡只有短提示无正文）。

**成本诊断（BusinessGraph 成本分析）**

- **唯一可信来源**：`answer_delta.data.costDiagnosis`（类型见 `src/types/costDiagnosis.ts`）。
- UI：`src/components/chat/CostDiagnosisCard.vue`（挂载于助手气泡下）。
- **`data.permissionDenied`**（常为 `answer_delta`，亦可在其它含 `data` 的帧）：为 `true` 或对象时，气泡顶部展示 **`el-alert` 权限说明**（`MessageRow.vue`），并清空本助手消息的 `costDiagnosis`。**兼容字段**：`suggestedScope` / `suggested_scope`，`requiredPermission` / `required_permission`（及根级兜底）；缺省时展示「—」。

**附件（可选）**

- 若后端仍发附件事件，需在扁平协议中约定字段并由 `sse.ts` 扩展；当前联调主线以实现 `answer_delta` + 时间线为准。

### EventSource：`onmessage` 收不到命名事件

若服务端每帧带有 **`event:` 行**（如 `event:answer_delta`），浏览器 **`EventSource.onmessage` 不会触发**：只有不带 `event:` 的帧会作为默认 `message` 送达。必须用 **`addEventListener('answer_delta', …)`**（以及其它事件名）分别订阅。

- 本项目：`src/utils/sse.ts` 中 **`connectAiSse`** 已对 `NAMED_SSE_EVENTS` 逐个 `addEventListener`，并额外保留 **`onmessage`** 作为兜底（例如网关改写后仅剩下默认 message 帧时，仍可依赖 JSON 体内的 **`event`** 字段分发）。
- 自行解析可读流（`fetch` + `ReadableStream`）时，需按 SSE 文本协议按 `\n\n` 分帧，读取 `event:` / `data:` 再分发；**不要将单次 chunk 当成完整 JSON**。

**超时**

- 创建 Run 的 HTTP：`axios` **`timeout` 120s**（`src/api/request.ts`）。
- SSE 为长连接，由浏览器 `EventSource` 维持；若网关有读超时需后端/运维一并放宽。

---

## 4. 导出文件列表接口

**前端调用**：`listExportRecords`（`src/api/exportApi.ts`）

| 项 | 说明 |
|----|------|
| 方法 | `GET` |
| 当前 path | `/exports` |
| 后端规划（可选） | `GET /api/ai/export/list` — 需统一 path 与响应数组元素结构 |

**响应**：`ExportRecord[]`（`src/types/export.ts`）

```typescript
{
  id: number
  fileName: string
  fileType: 'PDF' | 'EXCEL' | 'WORD' | 'PPT' | 'HTML'
  businessType: string
  creator: string
  createdAt: string  // ISO 字符串
  fileSize: number   // 字节
  status: 'pending' | 'ready' | 'failed'
  previewUrl?: string
  downloadUrl?: string
}
```

---

## 5. 下载文件接口

**前端调用**：`downloadExportRecord(recordId)`（`src/api/exportApi.ts`）

| 项 | 说明 |
|----|------|
| 方法 | `GET` |
| 当前 path | `/exports/{recordId}/download` |
| 后端规划（可选） | `GET /api/ai/export/download/{exportRecordId}` |

**响应体**（前端期望）：可直接下载的**签名 URL** 或临时链接：

```typescript
{ url: string; fileName: string }
```

Electron 主进程将用 `url` 拉取文件并 **另存为**（见 `electron/ipc.ts`）。若后端改为 **302 直链二进制**，需另改前端为 `session.downloadURL` 等方案。

**预览**：`GET /exports/{recordId}/preview` → `{ url: string }`

**删除**：`DELETE /exports/{recordId}`

---

## 6. 任务列表接口

**前端调用**：`listTasks`（`src/api/taskApi.ts`）

| 项 | 说明 |
|----|------|
| 方法 | `GET` |
| path | `/tasks`（支持 query params 透传） |

**单条结构**：`TaskItem`（`src/types/task.ts`）

```typescript
{
  id: number
  title: string
  description: string
  assignee: string
  store: string
  priority: 'low' | 'medium' | 'high'
  dueAt: string
  source: string
  status: 'todo' | 'in_progress' | 'done' | 'overdue'
}
```

**其它**：`POST /tasks` 创建；`PATCH /tasks/{taskId}` 更新状态；`GET /tasks/{taskId}` 详情。

---

## 7. 报表生成接口

**前端调用**：`src/api/reportApi.ts`

| 函数 | 方法 | Path |
|------|------|------|
| createReport | POST | `/reports` |
| previewReport | GET | `/reports/{reportId}/preview` |
| exportReport | POST | `/reports/{reportId}/export`，body `{ format: string }` |
| listReportHistory | GET | `/reports/history` |

**创建请求体**：`CreateReportRequest`（`src/types/report.ts`）

```typescript
{
  reportType: string
  orgScope?: Record<string, unknown>
  timeRange?: Record<string, unknown>
  format?: string
  includeAiSummary?: boolean
  includeCharts?: boolean
  includeDetails?: boolean
}
```

**响应**：`createReport` → `{ reportId: number }`；预览/导出 → `{ url: string }`；历史 → `ReportRecord[]`。

---

## 8. 联调最小路径（建议）

1. `POST /api/ai/runs` 返回 `{ runId }`（或 `run_id`，前端兼容）
2. **`GET /api/ai/runs/{runId}/events`**：SSE `data` 为**扁平 JSON**，顶层 **`event`**；`answer_delta` 多次推送正文片段，并可带 **`data.costDiagnosis`**
3. `POST /api/ai/runs/{runId}/stop` 可中断
4. 设 `VITE_USE_MOCK=false`、`VITE_API_BASE`、`VITE_SESSION_*`（见 `.env.example`）

更细的里程碑同步见 **`docs/TODO_DESKTOP_FRONTEND.md`**。
