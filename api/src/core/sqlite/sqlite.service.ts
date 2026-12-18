import { Injectable } from '@nestjs/common';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'fs';
import { resolve } from 'path';

/**
 * node:sqlite の DatabaseSync をラップする共通サービスクラス
 * DBファイルは DATA_DIR（既定: /app/data）配下に作成される
 *（compose.yml で ./api:/app をマウントしているため、
 *  コンテナをまたいでデータが持続する）
 *
 * テスト時は DATA_DIR に ":memory:" を指定すると
 * インメモリDBとして動作する（ファイル競合を回避）
 */
@Injectable()
export class CoreSqliteService {
  private readonly db: DatabaseSync;

  constructor() {
    const dataDir = process.env.DATA_DIR ?? resolve(process.cwd(), 'data');

    // ":memory:" の場合はインメモリDB、それ以外はファイルDB
    const dbPath =
      dataDir === ':memory:' ? ':memory:' : resolve(dataDir, 'app.db');

    if (dataDir !== ':memory:') {
      mkdirSync(dataDir, { recursive: true });
    }

    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
  }

  /**
   * SQL文を実行する
   * @param sql 実行するSQL文
   */
  exec(sql: string): void {
    this.db.exec(sql);
  }

  /**
   * プリペアドステートメントを取得する
   * @param sql SQL文
   * @returns StatementSync
   */
  prepare(sql: string) {
    return this.db.prepare(sql);
  }

  /**
   * DBファイルを閉じて解放する（テスト用）
   */
  close(): void {
    this.db.close();
  }
}