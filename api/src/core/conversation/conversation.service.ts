import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { ChatMessage } from 'src/core/llm/types/chat-message';
import { Conversation } from 'src/core/conversation/types/conversation';
import { BadRequestException } from '@nestjs/common';
import { ChatRole } from 'src/core/llm/types/chat-message';
import { CoreSqliteService } from 'src/core/sqlite/sqlite.service';

@Injectable()
export class ConversationService {
  constructor(private readonly sqliteService: CoreSqliteService) {
    // テーブル作成
    this.sqliteService.exec(`
      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        character_id TEXT NOT NULL,
        created_at INTEGER NOT NULL DEFAULT (unixepoch())
      );
    `);

    this.sqliteService.exec(`
      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        conversation_id TEXT NOT NULL,
        seq INTEGER NOT NULL,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        FOREIGN KEY (conversation_id) REFERENCES conversations(id)
      );
    `);

    this.sqliteService.exec(`
      CREATE INDEX IF NOT EXISTS idx_messages_conversation_seq
        ON messages (conversation_id, seq);
    `);
  }

  /**
   * 全カンバセーションの概要を取得する
   * @returns カンバセーションのリスト（作成新しい順）
   */
  findAll(): { id: string; characterId: string; createdAt: number; messageCount: number }[] {
    const rows = this.sqliteService
      .prepare(
        `SELECT c.id, c.character_id, c.created_at,
                (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count
         FROM conversations c
         ORDER BY c.created_at DESC`,
      )
      .all() as {
      id: string;
      character_id: string;
      created_at: number;
      message_count: number;
    }[];

    return rows.map((row) => ({
      id: row.id,
      characterId: row.character_id,
      createdAt: row.created_at,
      messageCount: row.message_count,
    }));
  }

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
    this.sqliteService
      .prepare(
        'INSERT INTO conversations (id, character_id, created_at) VALUES (?, ?, ?)',
      )
      .run(conversation.id, characterId, Date.now());

    return conversation;
  }

  /**
   * IDに基づいてカンバセーションを取得する
   * @param id カンバセーションID
   * @returns 指定されたIDのカンバセーション
   */
  findById(id: string): Conversation {
    // DBからカンバセーションのメタ情報を取得する
    const row = this.sqliteService
      .prepare('SELECT character_id FROM conversations WHERE id = ?')
      .get(id) as { character_id?: string } | undefined;

    // カンバセーションが存在しない場合は例外をスローする
    if (!row) {
      throw new BadRequestException(`Conversation not found: ${id}`);
    }

    const messages = this.sqliteService
      .prepare(
        'SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY seq',
      )
      .all(id) as { role: string; content: string }[];

    return {
      id,
      characterId: row.character_id as string,
      messages: messages.map((m) => ({ role: m.role as ChatRole, content: m.content })),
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

    // 次に挿入するseq番号を取得する
    const row = this.sqliteService
      .prepare(
        'SELECT COALESCE(MAX(seq), -1) AS max_seq FROM messages WHERE conversation_id = ?',
      )
      .get(conversationId) as { max_seq?: number } | undefined;
    const seq = (row?.max_seq ?? -1) + 1;

    // メッセージをDBに追加する
    this.sqliteService
      .prepare(
        'INSERT INTO messages (conversation_id, seq, role, content) VALUES (?, ?, ?, ?)',
      )
      .run(conversationId, seq, message.role, message.content);
  }
}
