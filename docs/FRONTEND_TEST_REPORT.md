# 前端第一轮测试报告

## 测试环境

- **系统**：Darwin 22.6.0（macOS）
- **Node 版本**：v18.20.5
- **npm 版本**：10.8.2
- **Electron 版本**：33.4.11（已安装于 `node_modules/electron`；`package.json` 声明 `^33.3.1`）
- **VITE_USE_MOCK**：默认 **`true`**（`.env`）；真实联调见「真实后端联调第一轮」与 `.env.example`

## 最后一次构建验证

- **命令**：`npm run build`（`vue-tsc --noEmit && vite build`，含 `dist-electron/main.js`、`preload.mjs`）
- **日期**：2026-05-09（含 AI 真实联调查询、扁平 SSE、`/events`、成本诊断卡片、session 环境变量、`axios` 120s）
- **结果**：**通过**（退出码 **0**；Rollup 仅有 bundle 体积告警，非失败）

## 测试方式说明

在仓库内已完成：

- **`npm run build`**（多次复验，含本轮收口后的最后一次）
- **静态代码走查**（路由、Mock、`chatStore` / `sse.ts`、导出下载、各视图与近期改动）

当前 Agent 环境**只能**稳定完成 **build** 与 **代码级走查**。**Electron 窗口是否正常、另存为对话框、系统通知权限与展示**等，必须在**用户本机**执行 `npm run dev` 后**手动确认**（见下文「本机 Electron 实机测试步骤」）。

## 本机 Electron 实机测试步骤

在项目根目录执行：

```bash
cd /Users/lpy/Documents/wxProjectAi/gb-desktop-ai-workbench
npm install
npm run dev
```

**建议逐项确认：**

| 序号 | 测试内容 |
|------|----------|
| 1 | Electron 窗口是否正常打开 |
| 2 | 左侧导航各入口是否可点击、路由是否正常 |
| 3 | AI 对话页是否可输入内容并发送 |
| 4 | Mock SSE 是否在右侧面板按序展示过程 |
| 5 | 流式回复是否正常 |
| 6 | 对话区是否大致保持滚到底部（长内容时） |
| 7 | 本轮 Mock 是否在结束前出现 **PDF 附件卡片** |
| 8 | **任务督办**：点击表格行或「详情」是否弹出抽屉 |
| 9 | **导出中心**：「下载」是否弹出 **另存为** |
| 10 | 保存完成后是否有 **系统通知**（依系统设置与 `Notification.isSupported()`） |

若 `npm install` 曾使用 `--ignore-scripts`，需先执行 `npm run rebuild:electron` 再 `npm run dev`。

## 真实后端联调第一轮（BusinessGraph · 本月成本）

**链路**：用户输入「帮我看本月成本怎么样」→ **`POST {VITE_API_BASE}/ai/runs`** → **`GET {VITE_API_BASE}/ai/runs/{runId}/events`**（SSE）。

**前端已实现（代码级、`npm run build` 已通过）**：

| 项 | 说明 |
|----|------|
| 环境 | `.env.example`：`VITE_USE_MOCK=false`、`VITE_API_BASE=http://localhost:8090/api`、`VITE_SESSION_*`（**勿**在 `VITE_API_BASE` 已含 `/api` 时再拼出 `/api/api`） |
| 创建 Run | 请求体 `userId`、`departmentId`、`distributerId`、`message`（`src/stores/sessionStore.ts` + 输入框，**未写死在组件**） |
| SSE | **扁平信封** `event`；支持 `run_started` … `review_*`、`answer_delta`、`run_finished`、`error` 等（见 `src/utils/sse.ts`） |
| 流式正文 | 累加 `answer_delta`：`data.text` / `data.delta` / `displayText` 等 |
| 成本诊断 | **仅** `answer_delta.data.costDiagnosis` → `CostDiagnosisCard`（不信 GET run 的 `answerPreview`） |
| 停止 | `abortStream`（含「停止生成」）→ **`POST .../ai/runs/{runId}/stop`**（非 Mock） |
| HTTP 超时 | `src/api/request.ts` **120s**（适配约 55～60s 一轮） |

**本机联调结果（请在下表填写 / 勾选）**：

| 检查项 | 结果 | 备注 |
|--------|------|------|
| 实际 baseURL | ☐ | 例：`http://localhost:8090/api` |
| `departmentId` / `distributerId` 已配置且非 0 | ☐ | `.env` 或 `.env.local` |
| `POST /ai/runs` 成功 | ☐ |  |
| 响应含 `runId` | ☐ |  |
| SSE `GET .../events` 收到完整事件 | ☐ |  |
| Agent 时间线展示正常 | ☐ |  |
| `answer_delta` 流式展示 | ☐ |  |
| `costDiagnosis` 卡片展示 | ☐ |  |
| 「停止」触发 `POST .../stop` | ☐ |  |
| 发现问题 |  |  |

**本轮明确不做**：报表 / 营销 / 导出 / 任务 / 知识库 **真实 HTTP**（页面仍为 Mock 或占位）。

## 测试结果（代码 + 构建）

| 模块 | 测试项 | 结果 | 说明 |
|------|--------|------|------|
| 首页 | 页面正常显示 | ✅ | 静态区块与快捷入口（走查） |
| AI 对话 | Mock SSE 步骤展示 | ✅ | `simulateSse` + Agent 面板 |
| AI 对话 | 流式回复 | ✅ | `onDelta` 拼接正文 |
| AI 对话 | 自动滚动到底部 | ✅ | `AiChatView` 监听消息/步骤并 `setScrollTop` |
| AI 对话 | Mock 附件卡片 | ✅ | `sse.ts` 在结束前 `onAttachment`；`chatStore` 写入 `attachments` |
| 导出中心 | 下载 IPC | ⚠️ | 代码路径完整；**另存为/通知须本机实机确认** |
| 报表中心 | 页面展示 | ✅ | 走查 |
| 营销增长 | 方案卡片 | ✅ | 走查 |
| 任务中心 | 任务列表 | ✅ | Mock 表格 |
| 任务中心 | 任务详情抽屉 | ✅ | `TaskDetailDrawer` + `getTaskDetail` |
| 构建 | `npm run build` | ✅ | 2026-05-09 复验通过 |

### 按页面补充

#### 1. 首页 Dashboard

| 检查项 | 结论 |
|--------|------|
| 今日提醒 / 待办 / 最近文件 | ✅ |
| 快捷入口 | ✅ |

#### 2. AI 对话页

| 检查项 | 结论 |
|--------|------|
| 用户消息、Agent 面板、步骤、流式 | ✅ |
| 滚动到底部 | ✅ |
| 发送中 / 停止 | ✅ |
| 附件卡片 | ✅ Mock PDF |

#### 3. 报表 / 营销 / 导出

| 页面 | 结论 |
|------|------|
| 报表中心 | ✅ |
| 营销增长 | ✅ |
| 导出列表与 fallback | ✅；下载 IPC **本机验** |

#### 4. 任务中心

| 检查项 | 结论 |
|--------|------|
| 列表与状态 | ✅ |
| 详情抽屉 | ✅ |

## 已关闭的遗留项（相对初版报告）

以下已在**小修迭代**中落地，第一轮 **Mock 演示路径**可视为**基本收口**（真实业务联调仍待第二阶段）：

1. AI 对话区自动滚动  
2. Mock 附件与附件卡片  
3. 任务详情抽屉  

**仍依赖本机实机**：导出下载另存为、下载成功系统通知、长时间稳定性等。

## 残余与后续（非本轮范围）

- **第四阶段桌面能力**：失败提示、重名覆盖、大文件进度等（见 `TODO_DESKTOP_FRONTEND.md`）。
- **其他业务真实接口**：报表、营销、导出、任务、知识库等，待后续排期。
- **登录态**：`request` 尚未接 `Authorization`，需与后端商定 Cookie / Token 后再接 SSE 跨域与头策略。

## 文档与默认环境

- 仓库默认 **`.env`** 仍为 **`VITE_USE_MOCK=true`**，无后端也可开发。
- 真实联调复制 **`.env.example`** 为 `.env.local`（或编辑 `.env`），填会话 ID 与 baseURL。

## ~~本轮未做（历史记录）~~

上述「真实后端联调第一轮」已在代码侧接好（关闭 Mock 后生效）；**本表以下旧条目不适用于当前 `main`**：

- ~~未将 `VITE_USE_MOCK` 设为 `false`~~ → 默认仍为 `true`，由本地环境切换。
- ~~未对接真实后端~~ → AI Run + `/events` SSE + stop + 成本诊断已对接；待你与后端实机勾选上表。

---

```text id="d1uupm"
当前 Agent 环境只能完成 build 和代码级走查，Electron 窗口、下载另存为、系统通知需要在用户本机 npm run dev 后手动确认。
```

**说明（环境限制）**  
与上文一致：Agent 侧以 **`npm run build`** 与 **代码级走查** 为主；**Electron 窗口、另存为、系统通知**须在 **`npm run dev`** 后按「本机 Electron 实机测试步骤」**手动确认**。

**小结**  
第一轮 **Mock** 与 **AI 成本联调所需前端能力**（切换 Mock、扁平 SSE、`/events`、成本诊断、stop、会话环境变量、HTTP 超时）已落地；**上表「本机联调结果」**须在后端就绪后由你在本机 **`npm run dev`** 勾选并补充问题记录。其他模块真实接口见 `TODO_DESKTOP_FRONTEND.md`。
