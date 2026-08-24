import {
  Agent,
  AgentContext,
  AgentInput,
  AgentOutput
} from './types'
import { ChatMessage, TaskStatus } from '../shared/types'
import { ToolContext } from '../tools/types'

export interface CodeAgentConfig {
  defaultModel: string
  maxContextTokens: number
}

function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export class CodeAgentImpl implements Agent {
  id: string
  kind: 'code'
  private config: CodeAgentConfig

  constructor(id: string, config: CodeAgentConfig) {
    this.id = id
    this.kind = 'code'
    this.config = config
  }

  async handle(input: AgentInput, context: AgentContext): Promise<AgentOutput> {
    const now = Date.now()

    const targetPath =
      typeof input.task.payload?.targetPath === 'string'
        ? (input.task.payload.targetPath as string)
        : 'tmp/code-agent-output.txt'

    const userMessages = input.messages.filter(message => message.role === 'user')
    const lastUserMessage =
      userMessages.length > 0 ? userMessages[userMessages.length - 1] : undefined

    const contentSource =
      input.task.payload?.content ??
      lastUserMessage?.content ??
      ''

    const originalContent = await this.readFileIfExists(
      targetPath,
      input,
      context
    )

    const content = await this.buildContentWithLLMFromFile(
      targetPath,
      originalContent,
      String(contentSource),
      context
    )

    const assistantMessage: ChatMessage = {
      id: generateId(),
      role: 'assistant',
      name: 'code-agent',
      content: `writing to ${targetPath}`,
      timestamp: now
    }

    const updatedTask = {
      ...input.task,
      status: 'completed' as TaskStatus,
      updatedAt: now
    }

    const toolInvocations = [
      {
        taskId: input.task.id,
        toolName: 'write_file',
        args: {
          path: targetPath,
          content
        }
      }
    ]

    return {
      updatedTask,
      updatedPlan: input.plan,
      messages: [assistantMessage],
      toolInvocations
    }
  }

  private async readFileIfExists(
    path: string,
    input: AgentInput,
    context: AgentContext
  ): Promise<string> {
    const toolContext: ToolContext = {
      invocationId: generateId(),
      taskId: input.task.id,
      workspaceRoot: context.workspaceRoot,
      cwd: context.workspaceRoot
    }

    try {
      const result = await context.toolExecutor.invoke(
        'read_file',
        { path },
        toolContext
      )

      if (!result.success || !result.data) {
        return ''
      }

      const data = result.data as { content?: string }
      return data.content ?? ''
    } catch {
      return ''
    }
  }

  private async buildContentWithLLMFromFile(
    path: string,
    originalContent: string,
    instruction: string,
    context: AgentContext
  ): Promise<string> {
    const systemPrompt =
      'You are a senior TypeScript developer. Given the current file content and an instruction, output the new full content of the file. Do not include explanations.'

    const messageBody = [
      `File path: ${path}`,
      '',
      'Current file content:',
      '```',
      originalContent,
      '```',
      '',
      'User instruction:',
      instruction,
      '',
      'Respond with the new full file content only.'
    ].join('\n')

    const messages: ChatMessage[] = [
      {
        id: generateId(),
        role: 'user',
        content: messageBody,
        timestamp: Date.now()
      }
    ]

    const fallback =
      originalContent.length > 0 ? originalContent : instruction

    try {
      const response = await context.llm.chat(
        systemPrompt,
        messages,
        {
          model: this.config.defaultModel,
          maxTokens: this.config.maxContextTokens
        }
      )

      const text = response.assistantMessage.content.trim()

      if (text.length > 0) {
        return text
      }
    } catch {
    }

    return fallback
  }
}
