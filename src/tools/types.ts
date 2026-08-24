import { UUID } from '../shared/types'
import { LLMToolParameterSchema } from '../core/llm/LLMClient'

export type ToolCategory =
  | 'filesystem'
  | 'process'
  | 'git'
  | 'system'

export interface ToolContext {
  invocationId: UUID
  taskId?: UUID
  workspaceRoot: string
  cwd: string
  userId?: string
}

export interface ToolDefinition<TArgs extends object, TResult> {
  name: string
  category: ToolCategory
  description: string
  validateArgs(args: unknown): TArgs
  execute(args: TArgs, context: ToolContext): Promise<TResult>
  parameterSchema?: LLMToolParameterSchema
}

export interface RegisteredTool {
  definition: ToolDefinition<any, any>
}

export interface ToolRegistry {
  register(tool: RegisteredTool): void
  getTool(name: string): RegisteredTool | undefined
  listTools(): RegisteredTool[]
}

export interface ToolResult {
  id: UUID
  toolName: string
  success: boolean
  data?: unknown
  error?: string
}

export interface ToolExecutor {
  invoke(
    toolName: string,
    args: Record<string, unknown>,
    context: ToolContext
  ): Promise<ToolResult>
}
