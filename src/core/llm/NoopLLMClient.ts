import {
  LLMCallOptions,
  LLMClient,
  LLMModelConfig,
  LLMResponse
} from './LLMClient'
import { ChatMessage } from '../../shared/types'

function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export class NoopLLMClient implements LLMClient {
  async chat(
    systemPrompt: string,
    messages: ChatMessage[],
    config: LLMModelConfig,
    options?: LLMCallOptions
  ): Promise<LLMResponse> {
    const assistantMessage: ChatMessage = {
      id: generateId(),
      role: 'assistant',
      content: '',
      timestamp: Date.now()
    }

    return {
      assistantMessage,
      toolCalls: [],
      raw: {
        systemPrompt,
        messageCount: messages.length,
        model: config.model,
        options
      }
    }
  }
}

