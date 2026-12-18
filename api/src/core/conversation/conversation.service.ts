import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { ChatMessage } from 'src/core/llm/types/chat-message';
import { Conversation } from 'src/core/conversation/types/conversation';
import { BadRequestException } from '@nestjs/common';

@Injectable()
export class ConversationService {
  private readonly conversations = new Map<string, Conversation>();

  /**
   * チャット用カンバセーションを新規作成する
   * @param characterId キャラクターID
   * @returns 作成されたカンバセーション
   */
  create(characterId: string): Conversation {
    const conversation: Conversation = {
      id: randomUUID(),
      characterId,
      messages: [],
    };

    // 新規作成されたカンバセーションを保存する
    // TODO: 永続化の実装を追加する
    this.conversations.set(conversation.id, conversation);

    return conversation;
  }

  /**
   * IDに基づいてカンバセーションを取得する
   * @param id カンバセーションID
   * @returns 指定されたIDのカンバセーション
   */
  findById(id: string): Conversation {
    // TODO: 永続化されたカンバセーションの取得を実装する
    const conversation = this.conversations.get(id);

    // カンバセーションが存在しない場合は例外をスローする
    if (!conversation) {
      throw new BadRequestException(`Conversation not found: ${id}`);
    }

    return conversation;
  }

  /**
   * カンバセーションにメッセージを追加する
   * @param conversationId カンバセーションID
   * @param message 追加するメッセージ
   */
  addMessage(conversationId: string, message: ChatMessage): void {
    const conversation = this.findById(conversationId);

    conversation.messages.push(message);
  }
}
