import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CharacterEntity } from 'src/lore/character/entities/character.entity';
import { ContextEntity } from 'src/lore/context/entities/context.entity';
import { ConversationEntity } from 'src/core/conversation/entities/conversation.entity';
import { MessageEntity } from 'src/core/conversation/entities/message.entity';

/**
 * TypeORM の_root_ モジュール
 * DBファイルは DATA_DIR（既定: ./data）配下の database.db に作成される
 *（compose.yml で ./api:/app をマウントしているため、
 *  コンテナをまたいでデータが持続する）
 *
 * テスト時は DATA_DIR に ":memory:" を指定すると
 * インメモリDBとして動作する（ファイル競合を回避）
 */
const DB_PATH = 'database.db';

const ENTITIES = [
  CharacterEntity,
  ContextEntity,
  ConversationEntity,
  MessageEntity,
];

function resolveDatabasePath(): string {
  const dataDir = process.env.DATA_DIR ?? './data';
  return dataDir === ':memory:' ? ':memory:' : `${dataDir}/${DB_PATH}`;
}

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        type: 'better-sqlite3',
        database: resolveDatabasePath(),
        entities: ENTITIES,
        // NOTE: 旧 CoreSqliteService は journalMode: 'WAL' で運用していた。
        //  @nestjs/typeorm の sqlite ドライバは WAL を既定値として有効にするため、
        //  明示的な指定は不要（未対応のオプションとしてエラーになる場合に備えて削除）
        synchronize: true, // エンティティ定義からテーブルを自動生成する
      }),
    }),
    // @InjectRepository(...) が解決できるようリポジトリを各 feature モジュールへ公開する
    TypeOrmModule.forFeature(ENTITIES),
  ],
  exports: [TypeOrmModule],
})
export class SqliteModule {}
