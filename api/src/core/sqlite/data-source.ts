import { DataSource } from 'typeorm';
import { CharacterEntity } from 'src/lore/character/entities/character.entity';
import { ContextEntity } from 'src/lore/context/entities/context.entity';
import { ConversationEntity } from 'src/core/conversation/entities/conversation.entity';
import { MessageEntity } from 'src/core/conversation/entities/message.entity';

/**
 * TypeORM CLI（migration:generate / migration:run 等）用のデータソース定義
 *
 *  アプリ起動時に使う SqliteModule の接続設定（sqlite.module.ts）と
 *  エンティティ・マイグレーションの参照先を揃えるためのもの。
 *  CLI 経由でのみ使用し、アプリ本体は SqliteModule を参照する。
 */
const DB_PATH = 'database.db';

function resolveDatabasePath(): string {
  const dataDir = process.env.DATA_DIR ?? './data';
  return dataDir === ':memory:' ? ':memory:' : `${dataDir}/${DB_PATH}`;
}

export const AppDataSource = new DataSource({
  type: 'better-sqlite3',
  database: resolveDatabasePath(),
  entities: [CharacterEntity, ContextEntity, ConversationEntity, MessageEntity],
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
  synchronize: false, // スキーマ変更はマイグレーションで管理する
  logging: ['error', 'warn'],
});