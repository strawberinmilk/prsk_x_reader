import { BadRequestException, Injectable } from '@nestjs/common';
import {
  ChatMessage,
  ChatResponse,
  ChatRole,
  OllamaChatResponse,
} from '../types/chat-message';
import { LlmProvider } from './llm-provider.interface';

@Injectable()
export class OllamaProvider implements LlmProvider {
  static readonly TOKEN = 'OllamaProvider';
  readonly name = 'ollama';

  private readonly baseUrl =
    process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434';

  private readonly model = process.env.OLLAMA_MODEL ?? 'qwen3:8b';

  /**
   * Ollamaの /api/chat に送信し、応答を取得する
   * @param messages 送信するチャットメッセージの配列
   * @returns 共通形式の応答
   */
  async chat(messages: ChatMessage[]): Promise<ChatResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.model,
          messages,
          stream: false,
          think: process.env.OLLAMA_THINK?.match(/true/i) ? true : false,
        }),
      });

      if (!response.ok) {
        throw new BadRequestException(
          `Ollama request failed: ${response.status} ${response.statusText}`,
        );
      }

      const data = (await response.json()) as OllamaChatResponse;

      return {
        message: {
          role: data.message.role ?? ChatRole.Assistant,
          content: data.message.content,
        },
        model: data.model,
      };
    } catch (error) {
      console.error('Error occurred while chatting with Ollama:', error);
      throw new BadRequestException('Failed to get response from LLM');
    }
  }
}
