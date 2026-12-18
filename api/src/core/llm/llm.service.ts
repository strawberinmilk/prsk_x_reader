import { Injectable } from '@nestjs/common';
import { ChatMessage, OllamaChatResponse } from './types/chat-message';
import { BadRequestException } from '@nestjs/common';

@Injectable()
export class LlmService {
  private readonly baseUrl =
    process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434';

  private readonly model = process.env.OLLAMA_MODEL ?? 'qwen3:8b';

  /**
   * LLMにチャットメッセージを送信し、応答を取得する
   * @param messages 送信するチャットメッセージの配列
   * @returns LLMからの応答メッセージの内容
   */
  async chat(messages: ChatMessage[]): Promise<OllamaChatResponse> {
    try {
      console.log(messages);
      // const response = await fetch(`${this.baseUrl}/api/chat`, {
      //   method: 'POST',
      //   headers: {
      //     'Content-Type': 'application/json',
      //   },
      //   body: JSON.stringify({
      //     model: this.model,
      //     messages,
      //     stream: false,
      //     think: process.env.OLLAMA_THINK?.match(/true/i) ? true : false,
      //   }),
      // });
      const response = await fetch(`http://127.0.0.1:8080/v1/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/event-stream',
        },
        body: JSON.stringify({
          messages,
          experimental_speed_projection: true,
          model: 'qwen3.8-flash-next-iq2_xs',
          reasoning_effort: 'high',
          stream: true,
          temperature: 0.6,
          top_k: 20,
          top_p: 0.95,
        }),
      });

      if (!response.ok) {
        throw new BadRequestException(
          `Ollama request failed: ${response.status} ${response.statusText}`,
        );
      }

      const data = (await response.json()) as OllamaChatResponse;
      return data;
    } catch (error) {
      console.error('Error occurred while chatting with LLM:', error);
      throw new BadRequestException('Failed to get response from LLM');
    }
  }
}
