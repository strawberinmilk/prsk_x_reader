import { Injectable } from '@nestjs/common';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'fs';
import { resolve } from 'path';
import { ChatRole } from 'src/core/llm/types/chat-message';

/**
 * node:sqlite の DatabaseSync をラップするサービスクラス
 * DBファイルは /app/data/conversations.db に作成される
 *（compose.yml で ./api:/app をマウントしているため、
 *  コンテナをまたいでデータが持続する）
 */
@Injectable()
export class SqliteService {
  private readonly db: DatabaseSync;

  constructor() {
    const dataDir = process.env.DATA_DIR ?? resolve(process.cwd(), 'data');
    mkdirSync(dataDir, { recursive: true });

    this.db = new DatabaseSync(resolve(dataDir, 'conversations.db'));
    this.db.exec('PRAGMA journal_mode = WAL;');

    // 会話テーブル
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        character_id TEXT NOT NULL,
        created_at INTEGER NOT NULL DEFAULT (unixepoch())
      );
    `);

    // メッセージテーブル
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        conversation_id TEXT NOT NULL,
        seq INTEGER NOT NULL,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        FOREIGN KEY (conversation_id) REFERENCES conversations(id)
      );
    `);

    // 会話ごとにメッセージをseq順に取得するためのインデックス
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_messages_conversation_seq
        ON messages (conversation_id, seq);
    `);
  }

  /**
   * 会話を1件作成する
   * @param id 会話ID
   * @param characterId キャラクターID
   */
  createConversation(id: string, characterId: string): void {
    this.db
      .prepare(
        'INSERT INTO conversations (id, character_id, created_at) VALUES (?, ?, ?)',
      )
      .run(id, characterId, Date.now());
  }

  /**
   * 会話のキャラクターIDを取得する
   * @param id 会話ID
   * @returns キャラクターID（存在しない場合は null）
   */
  getCharacterId(id: string): string | null {
    const row = this.db
      .prepare('SELECT character_id FROM conversations WHERE id = ?')
      .get(id) as { character_id?: string } | undefined;

    return row?.character_id ?? null;
  }

  /**
   * 会話にメッセージを追加する
   * @param conversationId 会話ID
   * @param role メッセージの役割
   * @param content メッセージの本文
   */
  addMessage(conversationId: string, role: ChatRole, content: string): void {
    const seq = this.nextSeq(conversationId);

    this.db
      .prepare(
        'INSERT INTO messages (conversation_id, seq, role, content) VALUES (?, ?, ?, ?)',
      )
      .run(conversationId, seq, role, content);
  }

  /**
   * 会話のメッセージをseq順にすべて取得する
   * @param conversationId 会話ID
   * @returns メッセージのリスト
   */
  getMessages(
    conversationId: string,
  ): { role: ChatRole; content: string }[] {
    const rows = this.db
      .prepare(
        'SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY seq',
      )
      .all(conversationId) as { role: string; content: string }[];

    return rows.map((row) => ({ role: row.role as ChatRole, content: row.content }));
  }

  /**
   * 指定された会話の次に挿入するseq番号を取得する
   * @param conversationId 会話ID
   * @returns 次のseq番号
   */
  private nextSeq(conversationId: string): number {
    const row = this.db
      .prepare(
        'SELECT COALESCE(MAX(seq), -1) AS max_seq FROM messages WHERE conversation_id = ?',
      )
      .get(conversationId) as { max_seq?: number } | undefined;

    return (row?.max_seq ?? -1) + 1;
  }
}