import { defineStore } from 'pinia'
import type { TaskItem } from '@/types/task'
import { listTasks } from '@/api/taskApi'

export const useTaskStore = defineStore('task', {
  state: () => ({
    items: [] as TaskItem[],
    loading: false,
  }),
  actions: {
    async load() {
      this.loading = true
      try {
        this.items = await listTasks()
      } finally {
        this.loading = false
      }
    },
  },
})
