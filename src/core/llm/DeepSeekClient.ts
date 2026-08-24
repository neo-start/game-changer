import {
  LLMCallOptions,
  LLMClient,
  LLMModelConfig,
  LLMResponse,
  LLMToolSchema
} from './LLMClient'
import { ChatMessage } from '../../shared/types'

interface DeepSeekClientConfig {
  apiKey: string
  baseUrl?: string
}

type DeepSeekRole = 'system' | 'user' | 'assistant' | 'tool'

interface DeepSeekMessage {
  role: DeepSeekRole
  content: string
  tool_call_id?: string
}

interface DeepSeekToolFunction {
  name: string
  description?: string
  parameters?: Record<string, unknown>
}

interface DeepSeekTool {
  type: 'function'
  function: DeepSeekToolFunction
}

interface DeepSeekToolCallFunction {
  name: string
  arguments: string
}

interface DeepSeekToolCall {
  id: string
  type: 'function'
  function: DeepSeekToolCallFunction
}

interface DeepSeekChatCompletionChoice {
  message: {
    role: DeepSeekRole
    content: string | null
    tool_calls?: DeepSeekToolCall[]
  }
  finish_reason: string | null
}

interface DeepSeekChatCompletionResponse {
  id: string
  choices: DeepSeekChatCompletionChoice[]
  model: string
  created: number
}

declare const fetch: any

export class DeepSeekClient implements LLMClient {
  private apiKey: string
  private baseUrl: string

  constructor(config: DeepSeekClientConfig) {
    this.apiKey = config.apiKey
    this.baseUrl = config.baseUrl ?? 'https://api.deepseek.com'
  }

  async chat(
    systemPrompt: string,
    messages: ChatMessage[],
    config: LLMModelConfig,
    options?: LLMCallOptions
  ): Promise<LLMResponse> {
    const deepSeekMessages: DeepSeekMessage[] = []

    if (systemPrompt.trim().length > 0) {
      deepSeekMessages.push({
        role: 'system',
        content: systemPrompt
      })
    }

    for (const message of messages) {
      const role: DeepSeekRole = message.role

      deepSeekMessages.push({
        role,
        content: message.content,
        tool_call_id: message.toolCallId
      })
    }

    const tools = this.mapTools(options?.tools ?? [])

    const body: Record<string, unknown> = {
      model: config.model,
      messages: deepSeekMessages,
      temperature: config.temperature ?? 1,
      max_tokens: config.maxTokens,
      stream: false
    }

    if (tools.length > 0) {
      body.tools = tools
      if (options?.toolChoice) {
        body.tool_choice = options.toolChoice
      }
    } else {
      body.tool_choice = 'none'
    }

    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`
      },
      body: JSON.stringify(body)
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(
        `DeepSeek API error: ${response.status} ${response.statusText}: ${errorText}`
      )
    }

    const data = (await response.json()) as DeepSeekChatCompletionResponse

    if (!data.choices || data.choices.length === 0) {
      throw new Error('DeepSeek API returned no choices')
    }

    const choice = data.choices[0]
    const message = choice.message

    const assistantMessage: ChatMessage = {
      id: data.id,
      role: 'assistant',
      content: message.content ?? '',
      timestamp: data.created * 1000
    }

    const toolCalls =
      message.tool_calls?.map(toolCall => ({
        id: toolCall.id,
        name: toolCall.function.name,
        arguments: this.safeParseArguments(toolCall.function.arguments)
      })) ?? []

    return {
      assistantMessage,
      toolCalls,
      raw: data
    }
  }

  private mapTools(tools: LLMToolSchema[]): DeepSeekTool[] {
    return tools.map(tool => ({
      type: 'function',
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.parameters as unknown as Record<string, unknown>
      }
    }))
  }

  private safeParseArguments(value: string): Record<string, unknown> {
    try {
      const parsed = JSON.parse(value)
      if (parsed && typeof parsed === 'object') {
        return parsed as Record<string, unknown>
      }
    } catch {
    }

    return {}
  }
}
