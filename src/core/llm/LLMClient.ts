import { ChatMessage } from '../../shared/types'

export interface LLMToolParameterSchema {
  type: string
  description?: string
  properties?: Record<string, LLMToolParameterSchema>
  required?: string[]
  items?: LLMToolParameterSchema
}

export interface LLMToolSchema {
  name: string
  description: string
  parameters: LLMToolParameterSchema
}

export interface LLMToolCall {
  id: string
  name: string
  arguments: Record<string, unknown>
}

export interface LLMModelConfig {
  model: string
  temperature?: number
  maxTokens?: number
}

export interface LLMCallOptions {
  tools?: LLMToolSchema[]
  toolChoice?: 'auto' | 'none' | { name: string }
  stop?: string[]
}

export interface LLMResponse {
  assistantMessage: ChatMessage
  toolCalls: LLMToolCall[]
  raw: unknown
}

export interface LLMClient {
  chat(
    systemPrompt: string,
    messages: ChatMessage[],
    config: LLMModelConfig,
    options?: LLMCallOptions
  ): Promise<LLMResponse>
}

