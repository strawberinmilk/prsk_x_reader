import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { ChatMessage, ChatRole } from 'src/core/llm/types/chat-message';
import { CompleteMessage } from 'src/core/llm/types/stream-event';
import { Conversation } from 'src/core/conversation/types/conversation';
import { ConversationEntity } from 'src/core/conversation/entities/conversation.entity';
import { MessageEntity } from 'src/core/conversation/entities/message.entity';

/**
 * カンバセーションの永続化サービス
 * TypeORM のリポジトリ経由で conversations / messages テーブルを操作する
 */
@Injectable()
export class ConversationService {
  constructor(
    @InjectRepository(ConversationEntity)
    private readonly conversationRepository: Repository<ConversationEntity>,
    @InjectRepository(MessageEntity)
    private readonly messageRepository: Repository<MessageEntity>,
  ) {}

  /**
   * 全カンバセーションの概要を取得する
   * @returns カンバセーションのリスト（作成新しい順）
   */
  async findAll(): Promise<
    {
      id: string;
      characterId: string;
      createdAt: number;
      messageCount: number;
    }[]
  > {
    // 作成日時が新しい順に全カンバセーションを取得する
    const conversations = await this.conversationRepository.find({
      order: { createdAt: 'DESC' },
    });

    // メッセージ数をカンバセーション単位で一度に集計する（N+1 を回避）
    // GROUP BY によりクエリ発行回数は定数回に抑える
    const messageCounts = await this.countMessagesByConversation(
      conversations.map((conversation) => conversation.id),
    );

    return conversations.map((conversation) => ({
      id: conversation.id,
      characterId: conversation.characterId,
      createdAt: conversation.createdAt,
      messageCount: messageCounts.get(conversation.id) ?? 0,
    }));
  }

  /**
   * チャット用カンバセーションを新規作成する
   * @param characterId キャラクターID
   * @returns 作成されたカンバセーション
   */
  async create(characterId: string): Promise<Conversation> {
    const conversation: Conversation = {
      id: randomUUID(),
      characterId,
      messages: [],
    };

    // 新規作成されたカンバセーションを保存する
    await this.conversationRepository.save({
      id: conversation.id,
      characterId,
      createdAt: Date.now(),
    });

    return conversation;
  }

  /**
   * IDに基づいてカンバセーションを取得する
   * @param id カンバセーションID
   * @returns 指定されたIDのカンバセーション
   */
  async findById(id: string): Promise<Conversation> {
    // DBからカンバセーションのメタ情報を取得する
    const entity = await this.conversationRepository.findOne({ where: { id } });

    // カンバセーションが存在しない場合は例外をスローする
    if (!entity) {
      throw new BadRequestException(`Conversation not found: ${id}`);
    }

    // メッセージをseq順に取得する
    const messages = await this.messageRepository.find({
      where: { conversationId: id },
      order: { seq: 'ASC' },
    });

    return {
      id,
      characterId: entity.characterId,
      messages: messages.map((m) => ({
        role: m.role as ChatRole,
        content: m.content,
      })),
      // 直近の assistant メッセージに保存されている thinking（推論）内容
      lastThinking:
        [...messages]
          .reverse()
          .find((m) => m.role === ChatRole.Assistant && m.thinking)?.thinking ??
        undefined,
    };
  }

  /**
   * カンバセーションにメッセージを追加する
   * @param conversationId カンバセーションID
   * @param message 追加するメッセージ（thinking を含む場合は永続化もする）
   */
  async addMessage(
    conversationId: string,
    message: ChatMessage | CompleteMessage,
  ): Promise<void> {
    // 存在確認は件数だけを確認し、メッセージ履歴は取得しない
    const exists = await this.conversationRepository.count({
      where: { id: conversationId },
    });
    if (exists === 0) {
      throw new BadRequestException(`Conversation not found: ${conversationId}`);
    }

    // 次に挿入するseq番号を取得する
    const lastMessage = await this.messageRepository.findOne({
      where: { conversationId },
      order: { seq: 'DESC' },
    });
    const seq = lastMessage ? lastMessage.seq + 1 : 0;

    // メッセージをDBに追加する（thinking は assistant のみ保存対象）
    const thinking =
      'thinking' in message && message.role === ChatRole.Assistant
        ? (message.thinking ?? null)
        : null;

    await this.messageRepository.save({
      conversationId,
      seq,
      role: message.role,
      content: message.content,
      thinking,
    });
  }

  /**
   * カンバセーションIDごとのメッセージ件数を集計する
   * @param conversationIds 集計対象のカンバセーションID
   * @returns カンバセーションIDからメッセージ件数を引くマップ
   */
  private async countMessagesByConversation(
    conversationIds: string[],
  ): Promise<Map<string, number>> {
    const counts = new Map<string, number>();
    if (conversationIds.length === 0) {
      return counts;
    }

    const rows = await this.messageRepository
      .createQueryBuilder('message')
      .select('message.conversationId', 'conversationId')
      .addSelect('COUNT(*)', 'count')
      .where('message.conversationId IN (:...conversationIds)', {
        conversationIds,
      })
      .groupBy('message.conversationId')
      .getRawMany();

    for (const row of rows) {
      counts.set(row.conversationId, Number(row.count));
    }

    return counts;
  }
}
