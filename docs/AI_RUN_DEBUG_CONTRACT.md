# AI Run 调试数据契约（前后端对齐）

可复制给前端/联调群。**两套出口、同一套 summarize**，字段应对齐。

## 环境开关（联调必开）

两端都要开启：

```text
ai.harness.debug-context-enabled=true
```

未开启时，`harnessDebug` / `answer_delta.data` 内**不会**带下文所述摘要，属预期行为。

## 数据路径 A：GET Run 详情

- **请求**：`GET /api/ai/runs/{runId}`
- **调试摘要位置**（仅在 debug-context 打开时）：
  - 主路径：`harnessDebug.resolvedQueryContextSummary`（与 SSE 同源 summarize）
  - **顶层**：`harnessDebug` 上还可能**平铺**部分字段（例如 `queryScopeKind` 等），与 summary **同一套口径**，可能对 summary 中的字段做补充或重复；以前台**合并后去重**为准。

若前端 axios 收到 `{ code, data: { … } }` 等包装，需**剥壳**后再读 `harnessDebug`，与本文字段对齐。

## 数据路径 B：SSE 流（仅订阅流、不再 GET）

- **事件**：`answer_delta`
- **摘要位置**：`data.resolvedQueryContextSummary`（`ai.harness.debug-context-enabled=true` 时带上）
- **用途**：只拉 SSE 的页面可直接用该对象渲染 Run 调试，与 GET 路径下的 `harnessDebug.resolvedQueryContextSummary` **语义一致**。

前端建议：SSE 帧内每次携带的 summary 可**合并**到当前助手消息的调试态；若随后仍调用 `GET /api/ai/runs/{runId}`，应以 **GET 结果覆盖**同名字段（GET 为权威来源之一，便于与 Network 对齐）。

## 主查询口径（展示优先级）

调试 UI **不要**展示 **`queryDepartmentIds`**（与 `expandedSqlDepartmentIds` 同义的旧字段，易误导 Agent）。合并层仍可读该键仅为解析 `expandedSqlDepartmentIds` 做回退。

推荐 Run 调试摘要展示顺序（与前台 `AiRunDebugPanel` 对齐）：

1. **`queryScopeKind`** — 查询范围类型（主口径）
2. **`queryStoreIds`** — 门店 ID 列表（主口径）
3. **`queryRealDepartmentIds`** — 真实部门 ID 列表（主口径）
4. **`queryDistributerId`** — 集团/分销商维度（若有）
5. **`storeToDepartmentIds`** — **门店→部门**映射结构（JSON，结构以后端实际为准）
6. **SQL 范围（单独小节）**  
   - **`expandedSqlDepartmentIds`**：最终用于 **`department_id IN (...)`**（含子部门展开）的集合  
   - 若与 **`effectiveSqlDepartmentIds`** 不同，可同时展示以供核对
7. **`dishProfitAnswerPlan`**（对象，菜品毛利等）— 须在下列出口与摘要中**一并透出**（camelCase / `dish_profit_answer_plan` 由前端兼容）：
   - `type`
   - `sortKey` / `sort_key`
   - `sortDirection` / `sort_direction`
   - `focusRows` / `focus_rows`
   - `secondaryRows` / `secondary_rows`
   - `debug`

**后端对齐要求**：至少在 **`answer_delta.data.resolvedQueryContextSummary`**、`run_finished`、`GET /api/ai/runs/{id}`、`harnessDebug` 摘要及 Harness Replay JSON 中，与既有 summarize 同源透出 `dishProfitAnswerPlan`；若任一出口缺失则前台仅能显示「未返回」，无法区分「计划未生成」与「Composer 未遵守」。

## 工具执行后（菜品毛利等）

同一套 `resolvedQueryContextSummary`（或等价 merged 对象）中，还可能出现（**以实际返回为准**），例如：

- **`dishProfitAnswerPlan`**（回答计划对象，字段见上文）
- `usedBuildInsight`
- `buildInsightRequest`
- `buildInsightInputStoreRootIds`
- `buildInsightInputDepartmentIdsAllowFilter`
- `dishesCount`
- `salesDishCount`
- `riskLevel`

前端对 `dishProfitAnswerPlan` **固定展示占位行**（缺为「未返回」）；其余字段仅做**可选展示**。缺的字段不报错、不阻塞聊天正文。

## 与本仓库的对应关系

- **Vue 3 + Pinia + Element Plus**
- GET 剥壳：`src/api/aiApi.ts`（`unwrapAiRunDetailBody`）
- 合并 summarize：`src/utils/aiRunDebug.ts`（`mergeRunDetailBuckets`、`buildAiRunDebugFields`）
- SSE：`src/utils/sse.ts`（`answer_delta` → `onAnswerDeltaData`）
- 调试面板：`src/components/chat/AiRunDebugPanel.vue`

---

*文档版本随后台 summarize 字段迭代可继续增补；字段名以 camelCase / snake_case 双形态兼容由前端 merge 层处理。*
