import { ChatMessage } from 'src/core/llm/types/chat-message';

export interface Conversation {
  id: string;
  characterId: string;
  messages: ChatMessage[];
  /** 直近の assistant メッセージに含まれる thinking（推論）内容 */
  lastThinking?: string;
}
