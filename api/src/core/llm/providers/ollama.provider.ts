import { BadRequestException, Injectable } from '@nestjs/common';
import {
  ChatMessage,
  ChatResponse,
  ChatRole,
  OllamaChatResponse,
  OllamaChatStreamChunk,
} from '../types/chat-message';
import { LlmProvider } from './llm-provider.interface';
import {
  LlmTimeoutError,
  fetchWithTimeout,
  isAbortError,
} from './fetch-timeout';
import {
  StreamCallback,
  StreamEventType,
  StreamStats,
} from '../types/stream-event';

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
      // fetchWithTimeout がレスポンスヘッダまでの待ちにタイムアウトを付与する
      // （ヘッダ受領後のストリーミング中は切らない。詳細は fetch-timeout.ts 参照）
      const response = await fetchWithTimeout(`${this.baseUrl}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.model,
          messages,
          stream: false,
          think: this.thinkEnabled(),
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
      if (error instanceof LlmTimeoutError) {
        // タイムアウトは原因が分かりやすいメッセージをそのまま投げる
        throw new BadRequestException(error.message);
      }
      throw new BadRequestException('Failed to get response from LLM');
    }
  }

  /**
   * Ollamaの /api/chat にストリーミングで送信する
   * NDJSONで届く各チャンクから thinking / content を callback に流す
   * @param messages 送信するチャットメッセージの配列
   * @param callback 断片を受け取るコールバック
   * @param signal 外部中断用 AbortSignal（クライアント切断時に fetch を abort させる）
   * @returns 生成された応答（本文・thinking・モデル名）
   */
  async chatStream(
    messages: ChatMessage[],
    callback: StreamCallback,
    signal?: AbortSignal,
  ): Promise<{ content: string; thinking?: string; model: string }> {
    const startedAt = Date.now();

    // 既に切断済みならリクエスト自体を送らない
    signal?.throwIfAborted();

    let response: Response;
    try {
      // レスポンスヘッダまでの待ちにタイムアウトを付与する
      // （ヘッダ受領後のストリーミング中は切らない。fetch-timeout.ts 参照）
      response = await fetchWithTimeout(`${this.baseUrl}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.model,
          messages,
          stream: true,
          think: this.thinkEnabled(),
        }),
        // クライアント切断などの外部 abort を fetch まで伝播させる
        signal,
      });

      if (!response.ok || !response.body) {
        throw new BadRequestException(
          `Ollama request failed: ${response.status} ${response.statusText}`,
        );
      }
    } catch (error) {
      if (isAbortError(error)) {
        // クライアント切断による中断は Error イベントも流さずにそのまま伝播する
        console.error('Ollama stream aborted:', error);
        throw error;
      }
      const message =
        error instanceof LlmTimeoutError
          ? error.message
          : 'Ollama stream failed';
      callback({ type: StreamEventType.Error, error: message });
      console.error('Error occurred while streaming with Ollama:', error);
      throw new BadRequestException(message);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    let content = '';
    let thinking = '';
    let model = '';
    let statsSent = false;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // NDJSONの1行ずつを処理する
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        try {
          const chunk = JSON.parse(trimmed) as OllamaChatStreamChunk;
          model = chunk.model ?? model;

          const chunkThinking = chunk.message.thinking ?? '';
          const chunkContent = chunk.message.content ?? '';

          if (chunkThinking) {
            thinking += chunkThinking;
            callback({ type: StreamEventType.Thinking, delta: chunkThinking });
          }
          if (chunkContent) {
            content += chunkContent;
            callback({ type: StreamEventType.Content, delta: chunkContent });
          }

          // 最終チャンクに統計情報が含まれる
          if (chunk.done && !statsSent) {
            statsSent = true;
            const elapsedMs = chunk.total_duration
              ? chunk.total_duration / 1_000_000
              : Date.now() - startedAt;
            callback({
              type: StreamEventType.Done,
              stats: this.buildStats(
                chunk.eval_count,
                undefined,
                content.length,
                elapsedMs,
              ),
            });
          }
        } catch {
          // デコードに失敗した行はスキップする
        }
      }
    }

    // 統計チャンクが届かなかった場合は内容から近似値を計算する
    if (!statsSent) {
      callback({
        type: StreamEventType.Done,
        stats: this.buildStats(
          undefined,
          undefined,
          content.length,
          Date.now() - startedAt,
        ),
      });
    }

    return {
      content,
      thinking: thinking || undefined,
      model,
    };
  }

  /**
   * thinking モードの有効/無効を環境変数から判定する
   * @returns thinking モードが有効なら true
   */
  private thinkEnabled(): boolean {
    return !!process.env.OLLAMA_THINK?.match(/true/i);
  }

  /**
   * ストリーム完了時の統計イベントを組み立てる
   * @param completionTokens 生成トークン数（不明なら undefined）
   * @param totalTokens 合計トークン数（不明なら undefined）
   * @param contentChars 応答本文の文字数
   * @param elapsedMs 生成時間（ミリ秒）
   * @returns 統計情報
   */
  private buildStats(
    completionTokens: number | undefined,
    totalTokens: number | undefined,
    contentChars: number,
    elapsedMs: number,
  ): StreamStats {
    const tokensPerSec =
      completionTokens && elapsedMs > 0
        ? Number(((completionTokens / elapsedMs) * 1000).toFixed(2))
        : undefined;

    return {
      model: this.model,
      completionTokens,
      totalTokens,
      contentChars,
      elapsedMs,
      tokensPerSec,
    };
  }
}
