export type UUID = string

export type Role = 'user' | 'assistant' | 'system' | 'tool'

export interface ChatMessage {
  id: UUID
  role: Role
  content: string
  name?: string
  toolCallId?: string
  timestamp: number
}

export type TaskStatus =
  | 'pending'
  | 'in_progress'
  | 'completed'
  | 'failed'
  | 'cancelled'

