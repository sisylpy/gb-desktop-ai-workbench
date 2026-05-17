import type { CreateTaskRequest, TaskItem } from '@/types/task'

const tasks: TaskItem[] = [
  {
    id: 1,
    title: '核查通州店草鱼损耗',
    description: '根据 AI 提醒核查报损原因',
    assignee: '李店长',
    store: '通州店',
    priority: 'high',
    dueAt: new Date(Date.now() + 86400000).toISOString(),
    source: 'AI 经营分析',
    status: 'todo',
  },
  {
    id: 2,
    title: '确认五一套餐库存',
    description: '核对套餐原料与预估销量',
    assignee: '王采购',
    store: '华北区',
    priority: 'medium',
    dueAt: new Date(Date.now() + 172800000).toISOString(),
    source: '营销方案',
    status: 'in_progress',
  },
]

let nextId = 100

export async function listTasks(_params?: Record<string, unknown>): Promise<TaskItem[]> {
  return structuredClone(tasks)
}

export async function createTask(data: CreateTaskRequest): Promise<{ taskId: number }> {
  nextId += 1
  tasks.push({
    id: nextId,
    title: data.title,
    description: data.description ?? '',
    assignee: data.assignee ?? '未指派',
    store: data.store ?? '-',
    priority: data.priority ?? 'medium',
    dueAt: data.dueAt ?? new Date().toISOString(),
    source: '手动创建',
    status: 'todo',
  })
  return { taskId: nextId }
}

export async function updateTaskStatus(taskId: number, status: string): Promise<void> {
  const t = tasks.find((x) => x.id === taskId)
  if (t) t.status = status as TaskItem['status']
}

export async function getTaskDetail(taskId: number): Promise<TaskItem> {
  const t = tasks.find((x) => x.id === taskId)
  if (!t) throw new Error('任务不存在')
  return structuredClone(t)
}
