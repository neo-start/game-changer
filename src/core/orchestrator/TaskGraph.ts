import { TaskStatus } from '../../shared/types'

export type TaskType =
  | 'planning'
  | 'code_change'
  | 'run_tests'
  | 'system_operation'

export interface TaskNode {
  id: string
  type: TaskType
  title: string
  description: string
  parentId?: string
  dependsOn: string[]
  assignedAgentId?: string
  status: TaskStatus
  createdAt: number
  updatedAt: number
  payload?: Record<string, unknown>
}

export interface TaskPlan {
  rootTaskId: string
  tasks: TaskNode[]
}

