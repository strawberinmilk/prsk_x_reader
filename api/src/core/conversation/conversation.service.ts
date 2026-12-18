import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { ChatMessage } from 'src/core/llm/types/chat-message';
import { Conversation } from 'src/core/conversation/types/conversation';
import { BadRequestException } from '@nestjs/common';
import { SqliteService } from './sqlite.service';

@Injectable()
export class ConversationService {
  constructor(private readonly sqliteService: SqliteService) {}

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
    this.sqliteService.createConversation(conversation.id, characterId);

    return conversation;
  }

  /**
   * IDに基づいてカンバセーションを取得する
   * @param id カンバセーションID
   * @returns 指定されたIDのカンバセーション
   */
  findById(id: string): Conversation {
    // DBからカンバセーションのメタ情報とメッセージを取得する
    const characterId = this.sqliteService.getCharacterId(id);

    // カンバセーションが存在しない場合は例外をスローする
    if (!characterId) {
      throw new BadRequestException(`Conversation not found: ${id}`);
    }

    return {
      id,
      characterId,
      messages: this.sqliteService.getMessages(id),
    };
  }

  /**
   * カンバセーションにメッセージを追加する
   * @param conversationId カンバセーションID
   * @param message 追加するメッセージ
   */
  addMessage(conversationId: string, message: ChatMessage): void {
    // 存在確認のためカンバセーションを取得する（存在しなければ例外）
    this.findById(conversationId);

    // メッセージをDBに追加する
    this.sqliteService.addMessage(
      conversationId,
      message.role,
      message.content,
    );
  }
}
