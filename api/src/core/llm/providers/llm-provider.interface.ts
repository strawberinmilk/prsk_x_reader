import { ChatMessage, ChatResponse } from '../types/chat-message';
import { StreamCallback } from '../types/stream-event';

/**
 * LLMプロバイダの共通インターフェース
 * プロバイダごとのAPI差分を吸収し、入出力を ChatMessage / ChatResponse に揃える
 */
export interface LlmProvider {
  /** プロバイダ名（環境変数 LLM_PROVIDER の値に対応） */
  readonly name: string;

  /**
   * チャットメッセージを送信し、応答を取得する
   * @param messages 送信するチャットメッセージの配列
   * @returns 共通形式の応答
   */
  chat(messages: ChatMessage[]): Promise<ChatResponse>;

  /**
   * チャットメッセージを送信し、応答をストリーミングで取得する
   * LLMから届いた断片（thinking / content / 統計）を callback に流す
   * @param messages 送信するチャットメッセージの配列
   * @param callback 断片を受け取るコールバック
   * @param signal 外部中断用 AbortSignal（クライアント切断時に LLM 生成を止めるため）
   */
  chatStream(
    messages: ChatMessage[],
    callback: StreamCallback,
    signal?: AbortSignal,
  ): Promise<{
    /** 生成された応答本文 */
    content: string;
    /** 生成された thinking 内容（なければ undefined） */
    thinking?: string;
    /** 応答に使用されたモデル名 */
    model: string;
  }>;
}
