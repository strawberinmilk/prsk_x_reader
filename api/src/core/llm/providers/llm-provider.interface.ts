import { ChatMessage, ChatResponse } from '../types/chat-message';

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
}
