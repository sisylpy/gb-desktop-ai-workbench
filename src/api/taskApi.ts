import type { CreateTaskRequest, TaskItem } from '@/types/task'
import { useMock } from './config'
import { request } from './request'
import * as mock from './mock/taskMock'

export async function listTasks(params?: Record<string, unknown>): Promise<TaskItem[]> {
  if (useMock) return mock.listTasks(params)
  const res = await request.get<TaskItem[]>('/tasks', { params })
  return res.data
}

export async function createTask(data: CreateTaskRequest): Promise<{ taskId: number }> {
  if (useMock) return mock.createTask(data)
  const res = await request.post<{ taskId: number }>('/tasks', data)
  return res.data
}

export async function updateTaskStatus(taskId: number, status: string): Promise<void> {
  if (useMock) return mock.updateTaskStatus(taskId, status)
  await request.patch(`/tasks/${taskId}`, { status })
}

export async function getTaskDetail(taskId: number): Promise<TaskItem> {
  if (useMock) return mock.getTaskDetail(taskId)
  const res = await request.get<TaskItem>(`/tasks/${taskId}`)
  return res.data
}
