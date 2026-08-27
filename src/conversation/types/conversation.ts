import { ChatMessage } from 'src/llm/types/chat-message';

export interface Conversation {
  id: string;
  characterId: string;
  messages: ChatMessage[];
}
