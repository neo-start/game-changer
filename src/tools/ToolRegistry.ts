import {
  RegisteredTool,
  ToolContext,
  ToolExecutor,
  ToolRegistry,
  ToolResult
} from './types'

function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export class InMemoryToolRegistry implements ToolRegistry {
  private tools = new Map<string, RegisteredTool>()

  register(tool: RegisteredTool): void {
    this.tools.set(tool.definition.name, tool)
  }

  getTool(name: string): RegisteredTool | undefined {
    return this.tools.get(name)
  }

  listTools(): RegisteredTool[] {
    return Array.from(this.tools.values())
  }
}

export class DefaultToolExecutor implements ToolExecutor {
  private registry: ToolRegistry

  constructor(registry: ToolRegistry) {
    this.registry = registry
  }

  async invoke(
    toolName: string,
    args: Record<string, unknown>,
    context: ToolContext
  ): Promise<ToolResult> {
    const id = generateId()
    const tool = this.registry.getTool(toolName)

    if (!tool) {
      return {
        id,
        toolName,
        success: false,
        error: `Tool not found: ${toolName}`
      }
    }

    let validatedArgs: unknown

    try {
      validatedArgs = tool.definition.validateArgs(args)
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Invalid tool arguments'

      return {
        id,
        toolName,
        success: false,
        error: message
      }
    }

    try {
      const data = await tool.definition.execute(
        validatedArgs as never,
        context
      )

      return {
        id,
        toolName,
        success: true,
        data
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Tool execution failed'

      return {
        id,
        toolName,
        success: false,
        error: message
      }
    }
  }
}

