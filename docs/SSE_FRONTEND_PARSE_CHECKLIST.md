# SSE 前端解析与联调契约（与源码一致）

本文档描述**当前仓库已实现的** AI Run SSE 消费规则，供前后端对齐。实现位置以 `src/utils/sse.ts`、`src/stores/chatStore.ts` 为准；若有代码变更，须同步更新本节。

---

## 1. 前端当前期望的 SSE 格式

### 1.1 传输与信封

- URL：`GET {VITE_API_BASE}/ai/runs/{runId}/events`（收口 `aiRunEventsUrl`，见 `sse.ts`）。
- 每帧：`data:` 后为 **单行 JSON 字符串**（解析前 `trim()`）。
- 命名事件：服务端应发送 `event: <name>`；与 JSON 内 **`event` 字段**建议同时存在以便网关剥 `event:` 时仍能解析。

### 1.2 已注册命名的 SSE 事件（`NAMED_SSE_EVENTS`）

前端对下列事件名均执行 `eventSource.addEventListener(name, handler)`（见 §4）：

| 事件名 | 说明 |
|--------|------|
| `run_started` | 时间线 |
| `agent_started` | 时间线 |
| `agent_finished` | 时间线 |
| `tool_started` | 时间线 |
| `tool_finished` | 时间线 |
| `review_started` | 时间线 |
| `review_finished` | 时间线 |
| `answer_delta` | 正文增量 + 可选成本诊断（见 §2、§3） |
| `run_finished` | 时间线 + 结束回调（关闭本地 SSE 状态，**不** POST stop） |
| `error` | 时间线 + 业务错误回调（见 §5 与 §6） |
| `agent_observation` | 时间线（未在下列「联调清单」中列出，但已支持） |

**未在表中注册的新事件名**：当前不会在监听器中触发；后端新增事件需同步把名称加入 `NAMED_SSE_EVENTS`。

### 1.3 各事件字段使用方式（解析后 JSON 称 `payload`）

分发键 `ev` 的确定顺序（`handleFlatEnvelope`）：

1. `payload.event`（非空字符串）
2. 否则：若本帧由命名监听器进入，使用监听器事件名（如 `answer_delta`）
3. 若仍无 `ev`：**丢弃本帧**（不抛错、不调用 `onError`）

| 字段路径 | 用途 |
|----------|------|
| `event` | 与 `event:` 行、`addEventListener` 名对齐；缺失时依赖监听器回退名 |
| `runId` | 映射为时间线 `AgentStepEvent.runId`（缺省按 `0`） |
| `timestamp` | 时间线 `timestamp`（缺省用前端 `new Date().toISOString()`） |
| `status` | 参与 `inferStepStatus`；`error` 或与 `failed` 等 → 失败态 |
| `displayText` | 时间线文案；`answer_delta` 正文见 §2 |
| `agent` | 时间线 |
| `tool` | 时间线 |
| `data` | 对象；`answer_delta` 中取正文与 `costDiagnosis`；其它事件若 `displayText` 空可尝试 `data.message` 作为展示 |

---

## 2. `answer_delta` 解析规则（与 `extractAnswerDeltaText` 完全一致）

将 `data:` 解析得到的对象记为 `payload`。

**正文片段**（传给 `onDelta`，在 store 里**追加**到助手气泡 `content`）按以下顺序取**第一个**「非空字符串」：

1. `payload.data?.text` → `payload.data?.delta` → `payload.data?.chunk` → `payload.data?.content`（在同一 `data` 对象上依次尝试，**非**四选一并列优先级；即先 `text`，无则 `delta`…）
2. `payload.text`（信封根上）
3. `payload.displayText`
4. `''`（空串不触发 `onDelta`）

**约定说明**

- `payload.displayText` **仅兜底**：常见值如「回答已生成」不应作为正式长文；正式回答应放在 `payload.data.text`（或与 `delta` / `chunk` / `content` 之一对齐）。
- `data` 须为**对象**才读其内字段；若后端把 `data` 做成字符串，当前实现**不会**解析内层 JSON，需后端改为对象或前端另开需求。

---

## 3. `costDiagnosis` 解析规则

- **唯一来源**：`answer_delta` 帧内的 **`payload.data.costDiagnosis`**（对象）。
- 经 `parseCostDiagnosis` 映射到 `CostDiagnosis`（`src/types/costDiagnosis.ts`），再通过 `onCostDiagnosis` 写入当前助手消息的 `costDiagnosis`，由 `CostDiagnosisCard` 展示。

**明确不用于成本诊断卡片的路径**（当前产品约定）：

- `GET /api/ai/runs/{runId}` 的任意字段（含 `answerPreview`）
- `displayText`
- 其它非 `answer_delta.data.costDiagnosis` 的字段

---

## 4. `EventSource` 监听规则（`connectAiSse`）

### 4.1 命名事件

对每个 `NAMED_SSE_EVENTS` 中的名称执行：

```ts
eventSource.addEventListener('run_started', handler, false)
eventSource.addEventListener('agent_started', handler, false)
eventSource.addEventListener('agent_finished', handler, false)
eventSource.addEventListener('tool_started', handler, false)
eventSource.addEventListener('tool_finished', handler, false)
eventSource.addEventListener('review_started', handler, false)
eventSource.addEventListener('review_finished', handler, false)
eventSource.addEventListener('answer_delta', handler, false)
eventSource.addEventListener('run_finished', handler, false)
eventSource.addEventListener('error', handler, false)
eventSource.addEventListener('agent_observation', handler, false)
```

`handler` 内：`JSON.parse(event.data.trim())` → `handleFlatEnvelope(flat, eventName, handlers)`。

### 4.2 `onmessage` 兜底

**保留**：

```ts
eventSource.onmessage = (ev) => onData('message', ev.data)
```

- 语义：仅处理 **默认 `message`** 帧（无 `event:` 或网关改写后落到默认类型）。
- `handleFlatEnvelope` 在 `eventName === 'message'` 时**不会**用监听器名作回退键；此时必须依赖 **`payload.event`** 才能分发，否则本帧被丢弃（见 §1.3）。

### 4.3 与重复处理的关系

- **标准浏览器行为**：一帧只会按一种事件类型投递；**不会**对同一帧既进 `addEventListener('answer_delta')` 又进 `onmessage`。
- 若网关把命名帧改成默认 `message`，则只走 `onmessage` 一次；依赖 JSON 内 `event`。

### 4.4 传输层 `EventSource.onerror`

当前实现为**空函数**：不关闭连接、不调用业务 `onError`、不 POST stop（避免误杀 run）。业务失败以 SSE **`error` 事件帧**（§1.2 表）为准。

---

## 5. `JSON.parse` 失败规则（`onData`）

当某一帧 `JSON.parse(dataStr.trim())` 抛错时：

- **仅** `console.warn('[AI SSE] skip frame (invalid JSON)', { eventName, e })`
- **不**调用 `handlers.onError`
- **不**由此清空整轮聊天 UI
- **不**中断 `EventSource`（继续读后续帧）

**例外（与 parse 无关）**：服务端发送的 SSE **业务**事件 `event: error` 且 JSON 解析成功时，会走 `handleFlatEnvelope` → `handlers.onError`（见 `chatStore`：本地 `closeSseLocal`，**仍不** POST stop）。

---

## 6. `POST /api/ai/runs/{runId}/stop` 规则（`chatStore`）

| 场景 | 是否调用 stop |
|------|----------------|
| 用户点击「停止生成」 | **是**（`stopGeneratingByUser` → `stopAiRun`） |
| 关闭 / `EventSource.close()` | **否**（`closeSseLocal`） |
| 页面刷新、组件销毁 | **否**（当前未在 `onUnmounted` 里绑 stop；路由离开若需补行为另开需求） |
| 收到 SSE 业务 `error` 事件（解析成功） | **否**（仅 `closeSseLocal` + 提示文案） |
| 发送新一条用户消息前关闭上一轮连接 | **否**（`closeSseLocal('sendUserMessage:before_new_turn')`，**不** stop 后端） |
| 切换侧边会话 | **否**（`closeSseLocal('conversation_switch')`） |
| `run_finished` / 本地 `closeSseLocal('sse:run_finished')` | **否** |

---

## 7. 前端实际收到的原始 SSE 帧示例（请与后端核对）

> **填表说明**：本节应用 **DevTools → Network → {runId}/events → Response / EventStream** 中复制的**原始文本**替换或补全。下方为联调时拿到的**示例**（`runId`、时间戳、长 JSON 可能与现场不同；`answer_delta` 仅保留结构头尾，中间用省略号标出）。

### 7.1 `run_started`

```text
event:run_started
data:{"displayText":"任务已接收，开始执行…","event":"run_started","runId":1778344855542,"timestamp":"2026-05-10T00:41:38.504012+08:00","status":"running"}

```

### 7.2 `agent_started`

```text
event:agent_started
data:{"displayText":"正在识别任务类型…","agent":"WorkspaceRouterAgent","event":"agent_started","runId":1778344855542,"timestamp":"2026-05-10T00:41:41.17565+08:00","status":"running"}

```

### 7.3 `tool_started`

```text
event:tool_started
data:{"displayText":"调用工具：revenue_query","tool":"revenue_query","event":"tool_started","runId":1778344855542,"timestamp":"2026-05-10T00:41:47.00703+08:00","status":"running"}

```

### 7.4 `answer_delta`（结构与字段约定；正文很长时后端仍须发**合法单行 JSON**）

```text
event:answer_delta
data:{"displayText":"回答已生成","data":{"text":"本月成本总体平稳，仍可继续优化损耗与毛利结构。\n\n……","costDiagnosis":{"agentName":"CostDiagnosisAgent","summary":"本月成本总体平稳，仍可继续优化损耗与毛利结构。","riskLevel":"ok","keyMetrics":[],"findings":[],"recommendations":[],"needMoreData":false,"questions":[]}},"event":"answer_delta","runId":1778344855542,"timestamp":"2026-05-10T00:42:54.546372+08:00","status":"running"}

```

（联调时请把 `data` 整段替换为 Network 里**未改写**的单行；若含未转义换行/引号会导致 §5 的 parse skip。）

### 7.5 `run_finished`

```text
event:run_finished
data:{"displayText":"运行结束","runId":1778344855542,"status":"completed","event":"run_finished","timestamp":"2026-05-10T00:42:56.395076+08:00"}

```

---

## 8. 后端核对清单（可复制）

- [ ] 每帧均含可解析的 **`event:`** 行，且与 JSON 内 **`event`** 一致（或说明网关剥线后仅保留 JSON `event`）。
- [ ] `answer_delta` 的正式正文在 **`data.text`**（或 `delta` / `chunk` / `content`），`displayText` 仅为短提示也可接受。
- [ ] 成本诊断仅在 **`answer_delta.data.costDiagnosis`**。
- [ ] `data:` 体为**单行**合法 JSON，`run_finished` 能正常结束会话。
- [ ] 除用户显式取消外，服务端不依赖前端 `POST …/stop` 作为正常完成路径。
