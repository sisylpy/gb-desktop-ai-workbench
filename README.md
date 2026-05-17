# 餐饮集团 AI 工作台（Electron 桌面端）

多智能体经营办公工作台桌面客户端：Vue 3 + Vite + TypeScript + Electron。

## 环境要求

- **Node.js**：建议 **20 LTS** 或 **22**
- **npm**：10+
- **操作系统**：macOS / Windows（Electron 构建按需在目标平台执行）

## 安装依赖

在项目根目录执行：

```bash
npm install
```

若使用 `npm install --ignore-scripts`（跳过生命周期脚本），Electron 二进制可能未下载，需补执行：

```bash
npm run rebuild:electron
```

## 开发启动

```bash
npm run dev
```

将启动 Vite 开发服务并由 Electron 加载渲染进程（含热更新）。

## 构建

类型检查 + 生产构建（渲染层 `dist/`，主进程/预加载 `dist-electron/`）：

```bash
npm run build
```

仅验证类型：

```bash
npx vue-tsc --noEmit
```

安装包（需配置好 `package.json` 的 `build` 与图标等资源后使用）：

```bash
npm run pack
```

## Electron 下载能力说明

- **导出中心「下载」**：渲染进程通过 `window.electronAPI.downloadFile({ url, fileName })` 调用主进程；主进程弹出 **另存为**，再用 `fetch` 写入文件（见 `electron/ipc.ts`、`electron/preload.ts`）。
- 完成后在支持的环境下会尝试 **系统通知**（`Notification`）。
- **打开文件 / 在文件夹中显示**：IPC `open-file`、`show-in-folder` 已预留，可在后续流程中接入。

非 Electron 环境（浏览器）无 `electronAPI` 时，导出中心会退化为 `window.open(url)`。

## Mock / 真实 API 切换

环境变量见项目根目录 **`.env`**。

| 变量 | 含义 |
|------|------|
| `VITE_USE_MOCK` | `true`（默认）或非 `false`：使用 Mock，不经真实后端 |
| `VITE_USE_MOCK` | `false`：走真实 API（需后端可用且路径与 `src/api/*`、`src/utils/sse.ts` 一致） |
| `VITE_API_BASE` | axios / `EventSource` 基底 URL。若后端在 `http://localhost:8090/api`，应设为 **`http://localhost:8090/api`**（不要写 `.../api/api`；代码里 path 为 `/ai/runs` 等） |
| `VITE_SESSION_USER_ID` | 真实联调时创建 Run 的 `userId`，默认 `1` |
| `VITE_SESSION_DEPARTMENT_ID` | 真实联调时 **`departmentId`（须非 0）** |
| `VITE_SESSION_DISTRIBUTER_ID` | 真实联调时 **`distributerId`（须非 0）** |

完整示例见 **`.env.example`**。本地可覆盖：复制为 `.env.local`（勿提交敏感值）。

说明：

- **`VITE_USE_MOCK=true`**：Mock 数据在 `src/api/mock/*`，逻辑与 UI 可完整演示。
- **`VITE_USE_MOCK=false`**：走真实 API；当前已实现 **AI Run + SSE `/events` 扁平信封 + 成本诊断卡片** 等（见 **`docs/API_INTEGRATION.md`**）。`POST /api/ai/runs` 与 **`GET /api/ai/runs/{runId}/events`** 验证通过后再长期关闭 Mock。

## 文档

| 文件 | 说明 |
|------|------|
| `docs/需求与技术设计文档.md` | 产品与技术设计 |
| `docs/TODO_DESKTOP_FRONTEND.md` | 前端开发 TODO 与变更记录 |
| `docs/API_INTEGRATION.md` | 前后端接口与 SSE 约定 |

## 常见问题

**1. `npm install` 在 Electron postinstall 阶段失败或超时**

- 检查网络与代理；可配置 Electron 镜像（如公司镜像站）。
- 或先 `npm install --ignore-scripts`，再执行 `npm run rebuild:electron`。

**2. 开发启动白屏**

- 确认 `npm run dev` 无报错；Electron 需能访问 Vite 开发服务器地址（由 `vite-plugin-electron` 注入）。

**3. 关闭 Mock 后接口 404**

- 核对 `VITE_API_BASE` 与后端全局前缀；对照 `docs/API_INTEGRATION.md` 与 `src/api/*.ts` 中的 path 是否一致。

**4. SSE 无数据或与时间线不一致**

- 确认 **`GET {VITE_API_BASE}/ai/runs/{runId}/events`** 与 Cookie/鉴权/CORS；确认每条 `data` JSON 为**扁平信封**（顶层 **`event`** 字段），`answer_delta` 的正文片段与 `data.costDiagnosis` 形状见 **`docs/API_INTEGRATION.md`**。

**5. 下载无反应或失败**

- 在 Electron 中确认已暴露 `preload`；URL 需可被主进程 `fetch`，HTTPS 证书异常会导致失败。
