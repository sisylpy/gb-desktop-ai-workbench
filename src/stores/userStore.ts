import { defineStore } from 'pinia'
import type { OrgInfo, UserProfile } from '@/types/user'

export const useUserStore = defineStore('user', {
  state: () => ({
    profile: {
      id: 1,
      name: '演示用户',
      title: '区域经理',
    } as UserProfile,
    currentOrg: {
      id: 1,
      name: '华北餐饮集团（演示）',
    } as OrgInfo,
    unreadNotifications: 2,
  }),
  actions: {
    setOrg(org: OrgInfo) {
      this.currentOrg = org
    },
  },
})
