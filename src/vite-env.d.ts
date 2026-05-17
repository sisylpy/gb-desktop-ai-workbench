/// <reference types="vite/client" />

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
    /** When set, sidebar highlights this path instead of `route.path` */
    menuActive?: string
    /** Main content area without extra padding (full-bleed workbench pages) */
    fullBleed?: boolean
  }
}

interface ImportMetaEnv {
  readonly VITE_USE_MOCK?: string
  readonly VITE_API_BASE?: string
  readonly VITE_SESSION_USER_ID?: string
  readonly VITE_SESSION_DEPARTMENT_ID?: string
  readonly VITE_SESSION_DISTRIBUTER_ID?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare global {
  interface Window {
    electronAPI: {
      downloadFile: (payload: { url: string; fileName: string }) => Promise<
        | { canceled: true }
        | { path: string }
        | { error: string }
      >
      openFile: (filePath: string) => Promise<void>
      showInFolder: (filePath: string) => Promise<void>
    }
    /** D-Advisor 临时诊断导出：仅在业务顾问页挂载时注入（D-Advisor-10C 计划移除） */
    __exportConsultantDebug?: () => void
  }
}

export {}
