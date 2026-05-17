import { defineStore } from 'pinia'
import type { AiRunScopeMode } from '@/types/ai'

function readNumEnv(key: string, fallback: number): number {
  const v = import.meta.env[key]
  if (v === undefined || v === '') return fallback
  const n = Number(v)
  return Number.isFinite(n) ? n : fallback
}

function readOptionalScopeMode(): AiRunScopeMode | undefined {
  const raw = import.meta.env.VITE_SESSION_AI_SCOPE_MODE
  if (raw === undefined || raw === '') return undefined
  const u = String(raw).trim().toUpperCase()
  if (u === 'STORE' || u === 'GROUP') return u
  return undefined
}

/** 联调用：userId / departmentId / distributerId 来自环境变量，勿写死在组件内 */
export const useSessionStore = defineStore('session', {
  state: () => ({
    userId: readNumEnv('VITE_SESSION_USER_ID', 2),
    departmentId: readNumEnv('VITE_SESSION_DEPARTMENT_ID', 0),
    distributerId: readNumEnv('VITE_SESSION_DISTRIBUTER_ID', 0),
    /**
     * 可选：`STORE`（单店）/ `GROUP`（集团）。
     * 与同请求里仍有 departmentId 且要走集团语义时请务必显传 `GROUP`。
     */
    scopeMode: readOptionalScopeMode(),
  }),
  getters: {
    /**
     * 后端建会话：至少要有 departmentId（单店 STORE 推断）或 distributerId（集团 GROUP），不可两者皆为 0。
     */
    hasRealAiContext(state): boolean {
      return state.departmentId !== 0 || state.distributerId !== 0
    },
  },
})
