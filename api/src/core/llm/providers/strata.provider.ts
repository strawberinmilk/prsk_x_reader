import { BadRequestException, Injectable } from '@nestjs/common';
import {
  ChatMessage,
  ChatResponse,
  ChatRole,
  OpenAIChatResponse,
  OpenAIChatCompletionChunk,
} from '../types/chat-message';
import { LlmProvider } from './llm-provider.interface';
import { LlmTimeoutError, isAbortError } from './fetch-timeout';
import { httpRequestWithTimeout } from './http-request';
import {
  StreamCallback,
  StreamEventType,
  StreamStats,
} from '../types/stream-event';

@Injectable()
export class StrataProvider implements LlmProvider {
  static readonly TOKEN = 'StrataProvider';
  readonly name = 'strata';

  private readonly baseUrl =
    process.env.STRATA_BASE_URL ?? 'http://127.0.0.1:56061';

  private readonly model = process.env.STRATA_MODEL ?? 'qwen4';

  private readonly HEADER_HOST = process.env.STRATA_HEADER_HOST;

  /**
   * strataのOpenAI互換 /v1/chat/completions に送信し、応答を取得する
   * @param messages 送信するチャットメッセージの配列
   * @returns 共通形式の応答
   */
  async chat(messages: ChatMessage[]): Promise<ChatResponse> {
    const response = await this.sendRequest(messages, { stream: false });
    return this.toChatResponse(response);
  }

  /**
   * strataのOpenAI互換 /v1/chat/completions にストリーミングで送信する
   * 届いたチャンクを OpenAIChatCompletionChunk としてデコードし、
   * thinking（reasoning）と本文（content）を callback に流す
   * @param messages 送信するチャットメッセージの配列
   * @param callback 断片を受け取るコールバック
   * @param signal 外部中断用 AbortSignal（クライアント切断時に送信を中断させる）
   * @returns 生成された応答（本文・thinking・モデル名）
   */
  async chatStream(
    messages: ChatMessage[],
    callback: StreamCallback,
    signal?: AbortSignal,
  ): Promise<{ content: string; thinking?: string; model: string }> {
    const startedAt = Date.now();
    const reader = await this.openStream(messages, callback, signal);

    let content = '';
    let thinking = '';
    let model = '';
    // usage を含む統計チャンクを処理済みかを記録するフラグ
    let statsSent = false;

    // SSEの行を1行ずつデコードしてチャンクを処理する
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // 改行で区切られた各行を SSE data として処理する
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;

        const payload = trimmed.slice('data:'.length).trim();
        // ストリーミング終了マーカーは何もしない
        if (payload === '[DONE]') continue;

        try {
          const chunk = JSON.parse(payload) as OpenAIChatCompletionChunk;
          model = chunk.model ?? model;

          // usage を含むチャンク（choices が空）からトークン数を取得する
          if (chunk.usage && !statsSent) {
            statsSent = true;
            callback({
              type: StreamEventType.Done,
              stats: this.buildStats(
                chunk.usage.completion_tokens,
                chunk.usage.total_tokens,
                content.length,
                Date.now() - startedAt,
              ),
            });
          }

          const choice = chunk.choices[0];
          if (!choice) continue;

          const reasoning =
            choice.delta.reasoning ?? choice.delta.reasoning_content ?? '';
          const text = choice.delta.content ?? '';

          if (reasoning) {
            thinking += reasoning;
            callback({ type: StreamEventType.Thinking, delta: reasoning });
          }
          if (text) {
            content += text;
            callback({ type: StreamEventType.Content, delta: text });
          }
        } catch {
          // デコードに失敗した行はスキップする
        }
      }
    }

    // usage を含む統計チャンクが届かなかった場合は内容から近似値を計算する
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
   * OpenAI互換APIにチャットリクエストを送り、Response を返す
   * @param messages 送信するチャットメッセージの配列
   * @param options 送信に渡す追加のbodyオプション（stream など）
   * @returns HTTPレスポンスの Response
   */
  private async sendRequest(
    messages: ChatMessage[],
    options: { stream: boolean; signal?: AbortSignal },
  ): Promise<Response> {
    try {
      // Strata はカスタム Host ヘッダーを要求するが、fetch（undici）は
      // Host の上書きを無視して URL 由来のヘッダーを常に送信するため
      // （403 bad-host になる）、http モジュールベースの送信を使う。
      // タイムアウトの意味は fetchWithTimeout と同じ
      // （ヘッダ受領後のストリーミング中は切らない。http-request.ts 参照）
      const response = await httpRequestWithTimeout(
        `${this.baseUrl}/v1/chat/completions`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(this.HEADER_HOST ? { Host: this.HEADER_HOST } : {}),
          },
          body: JSON.stringify({
            model: this.model,
            messages,
            stream: options.stream,
            // ストリーミング時にusage（トークン数）を最終チャンクで取得する
            stream_options: options.stream
              ? { include_usage: true }
              : undefined,
            temperature: 0.6,
            top_p: 0.95,
          }),
          // クライアント切断などの外部 abort を送信まで伝播させる
          signal: options.signal,
        },
      );

      if (!response.ok) {
        const errorBody = await response.text();
        console.error('Strata API error:', {
          status: response.status,
          statusText: response.statusText,
          url: `${this.baseUrl}/v1/chat/completions`,
          headerHost: this.HEADER_HOST,
          body: errorBody,
        });

        throw new BadRequestException(
          `Strata request failed: ${response.status} ${response.statusText}`,
        );
      }

      return response;
    } catch (error) {
      console.error('Error occurred while chatting with Strata:', error);
      if (error instanceof LlmTimeoutError) {
        // タイムアウトは原因が分かりやすいメッセージをそのまま投げる
        throw new BadRequestException(error.message);
      }
      if (isAbortError(error)) {
        // クライアント切断などの中断は BadRequest 扱いにしない
        throw error;
      }
      throw new BadRequestException('Failed to get response from LLM');
    }
  }

  /**
   * 非ストリーミング応答を ChatResponse に変換する
   * @param response sendRequest の戻り値の Response
   * @returns 共通形式の応答
   */
  private async toChatResponse(response: Response): Promise<ChatResponse> {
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
  }

  /**
   * ストリーミング用の Response を取得する
   * @param messages 送信するチャットメッセージの配列
   * @param callback エラー時に Error イベントを流すためのコールバック
   * @returns 応答ボディの ReadableStream reader
   */
  private async openStream(
    messages: ChatMessage[],
    callback: StreamCallback,
    signal?: AbortSignal,
  ): Promise<ReadableStreamDefaultReader<Uint8Array>> {
    // 既に切断済みならリクエスト自体を送らない
    signal?.throwIfAborted();
    try {
      const response = await this.sendRequest(messages, {
        stream: true,
        signal,
      });
      if (!response.body) {
        throw new BadRequestException('Strata returned empty stream');
      }
      return response.body.getReader();
    } catch (error) {
      // sendRequest 内でタイムアウトは BadRequestException（原因が分かる
      // メッセージつき）に変換されるので、そちらのメッセージをそのまま流す
      if (isAbortError(error)) {
        // クライアント切断による中断は Error イベントも流さずにそのまま伝播する
        console.error('Strata stream aborted:', error);
        throw error;
      }
      const message =
        error instanceof BadRequestException
          ? error.message
          : 'Strata stream failed';
      callback({ type: StreamEventType.Error, error: message });
      console.error('Error occurred while streaming with Strata:', error);
      throw new BadRequestException(message);
    }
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
