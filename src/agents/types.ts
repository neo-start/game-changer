import { ChatMessage } from '../shared/types'
import { TaskNode, TaskPlan } from '../core/orchestrator/TaskGraph'
import { LLMClient } from '../core/llm/LLMClient'
import { ToolRegistry, ToolExecutor } from '../tools/types'

export type AgentKind =
  | 'orchestrator'
  | 'code'
  | 'system'
  | 'planner'
  | 'reviewer'

export interface AgentContext {
  id: string
  kind: AgentKind
  displayName: string
  llm: LLMClient
  tools: ToolRegistry
  toolExecutor: ToolExecutor
  workspaceRoot: string
}

export interface AgentInput {
  task: TaskNode
  plan?: TaskPlan
  messages: ChatMessage[]
}

export interface AgentOutput {
  updatedTask?: TaskNode
  updatedPlan?: TaskPlan
  messages: ChatMessage[]
  toolInvocations?: {
    taskId: string
    toolName: string
    args: Record<string, unknown>
  }[]
}

export interface Agent {
  id: string
  kind: AgentKind
  handle(input: AgentInput, context: AgentContext): Promise<AgentOutput>
}

