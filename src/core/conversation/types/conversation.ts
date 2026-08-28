import { ChatMessage } from 'src/core/llm/types/chat-message';

export interface Conversation {
  id: string;
  characterId: string;
  messages: ChatMessage[];
}
