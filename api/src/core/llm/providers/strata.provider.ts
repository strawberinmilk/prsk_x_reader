import { BadRequestException, Injectable } from '@nestjs/common';
import {
  ChatMessage,
  ChatResponse,
  ChatRole,
  OpenAIChatResponse,
} from '../types/chat-message';
import { LlmProvider } from './llm-provider.interface';

@Injectable()
export class StrataProvider implements LlmProvider {
  static readonly TOKEN = 'StrataProvider';
  readonly name = 'strata';

  private readonly baseUrl =
    process.env.STRATA_BASE_URL ?? 'http://127.0.0.1:56061';

  private readonly model = process.env.STRATA_MODEL ?? 'qwen4';

  /**
   * strataのOpenAI互換 /v1/chat/completions に送信し、応答を取得する
   * @param messages 送信するチャットメッセージの配列
   * @returns 共通形式の応答
   */
  async chat(messages: ChatMessage[]): Promise<ChatResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.model,
          messages,
          stream: false,
          temperature: 0.6,
          top_p: 0.95,
        }),
      });

      if (!response.ok) {
        throw new BadRequestException(
          `Strata request failed: ${response.status} ${response.statusText}`,
        );
      }

      const data = (await response.json()) as OpenAIChatResponse;

      const choice = data.choices[0];
      if (!choice) {
        throw new BadRequestException('Strata returned no choices');
      }

      return {
        message: {
          role: choice.message.role ?? ChatRole.Assistant,
          content: choice.message.content,
        },
        model: data.model,
      };
    } catch (error) {
      console.error('Error occurred while chatting with Strata:', error);
      throw new BadRequestException('Failed to get response from LLM');
    }
  }
}
