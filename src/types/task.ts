export interface CreateTaskRequest {
  title: string
  description?: string
  assignee?: string
  store?: string
  priority?: 'low' | 'medium' | 'high'
  dueAt?: string
}

export interface TaskItem {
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
