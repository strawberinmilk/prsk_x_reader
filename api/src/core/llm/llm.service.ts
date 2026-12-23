import { Injectable, Inject } from '@nestjs/common';
import { ChatMessage, ChatResponse } from './types/chat-message';
import { StreamCallback } from './types/stream-event';
import { LlmProvider } from './providers/llm-provider.interface';
import { OllamaProvider } from './providers/ollama.provider';
import { StrataProvider } from './providers/strata.provider';

/**
 * 利用可能なLLMプロバイダ
 * LLM_PROVIDER 環境変数で選択する（既定: strata）
 */
export const LLM_PROVIDERS = ['strata', 'ollama'] as const;

export type LlmProviderName = (typeof LLM_PROVIDERS)[number];

/**
 * LLMへのチャット送信をプロバイダ非依存で行うサービス
 * 実際のリクエストは選択された LlmProvider に委譲する
 */
@Injectable()
export class LlmService {
  private readonly provider: LlmProvider;

  constructor(
    @Inject(OllamaProvider.TOKEN) ollamaProvider: OllamaProvider,
    @Inject(StrataProvider.TOKEN) strataProvider: StrataProvider,
  ) {
    const providers: LlmProvider[] = [ollamaProvider, strataProvider];

    const requested = (process.env.LLM_PROVIDER ?? '')
      .trim()
      .toLowerCase() as LlmProviderName;

    const providerName = LLM_PROVIDERS.includes(requested)
      ? requested
      : 'strata';

    const provider = providers.find(
      (provider) => provider.name === providerName,
    );

    if (!provider) {
      throw new Error(
        `LLM provider not available: ${providerName}. ` +
          `Available providers: ${LLM_PROVIDERS.join(', ')}`,
      );
    }

    this.provider = provider;
  }

  /**
   * LLMにチャットメッセージを送信し、応答を取得する
   * @param messages 送信するチャットメッセージの配列
   * @returns 共通形式の応答メッセージ
   */
  async chat(messages: ChatMessage[]): Promise<ChatResponse> {
    return this.provider.chat(messages);
  }

  /**
   * LLMにチャットメッセージを送信し、応答をストリーミングで取得する
   * プロバイダから届いた断片（thinking / content / 統計）をそのまま callback に流す
   * @param messages 送信するチャットメッセージの配列
   * @param callback 断片を受け取るコールバック
   * @param signal 外部中断用 AbortSignal（クライアント切断時に fetch まで伝播させる）
   * @returns 共通形式の生成結果（本文・thinking・モデル名）
   */
  async chatStream(
    messages: ChatMessage[],
    callback: StreamCallback,
    signal?: AbortSignal,
  ): Promise<{ content: string; thinking?: string; model: string }> {
    return this.provider.chatStream(messages, callback, signal);
  }
}
