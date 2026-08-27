import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { ChatMessage } from 'src/core/llm/types/chat-message';
import { Conversation } from 'src/core/conversation/types/conversation';

@Injectable()
export class ConversationService {
  private readonly conversations = new Map<string, Conversation>();

  create(characterId: string): Conversation {
    const conversation: Conversation = {
      id: randomUUID(),
      characterId,
      messages: [],
    };

    this.conversations.set(conversation.id, conversation);

    return conversation;
  }

  findById(id: string): Conversation {
    const conversation = this.conversations.get(id);

    if (!conversation) {
      throw new Error(`Conversation not found: ${id}`);
    }

    return conversation;
  }

  addMessage(conversationId: string, message: ChatMessage): void {
    const conversation = this.findById(conversationId);

    conversation.messages.push(message);
  }
}
