import { defineStore } from 'pinia'
import type { AiWorkspaceMode } from '@/types/ai'

export const useWorkspaceStore = defineStore('workspace', {
  state: () => ({
    lastFocusedModule: 'chat' as string,
    pinnedModes: ['AUTO_SCAN', 'BUSINESS_CHAT'] as AiWorkspaceMode[],
  }),
})
