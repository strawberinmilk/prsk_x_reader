import { Logger } from '@nestjs/common';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CharacterEntity } from 'src/lore/character/entities/character.entity';
import { ContextEntity } from 'src/lore/context/entities/context.entity';
import { ConversationEntity } from 'src/core/conversation/entities/conversation.entity';
import { MessageEntity } from 'src/core/conversation/entities/message.entity';
import { backupDatabaseFile, resolveSynchronize } from './db-backup';

/**
 * TypeORM の_root_ モジュール
 * DBファイルは DATA_DIR（既定: ./data）配下の database.db に作成される
 *（compose.yml で ./api:/app をマウントしているため、
 *  コンテナをまたいでデータが持続する）
 *
 * テスト時は DATA_DIR に ":memory:" を指定すると
 * インメモリDBとして動作する（ファイル競合を回避）
 *
 * スキーマ管理はTypeORMマイグレーション（issue #25）。
 *  起動時に未適用のマイグレーションを実行する（migrationsRun）。
 *  synchronize は DB_SYNCHRONIZE=true（1/yes/y）を明示した時のみ有効。
 *  未設定なら無効（既定）。エンティティ変更時にキャラ設定や会話履歴が
 *  自動書き換えられる事故を防ぐ。
 *  既存DB（synchronize 時代）からの移行は `yarn db:baseline` を参照。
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

/**
 * 起動時に既存DBファイルのスナップショットを取る（失敗しても起動は止めない）
 *  - `:memory:` や初回起動（ファイル未存在）はスキップ
 *  - バックアップは <DATA_DIR>/backups/database-<timestamp>.db に残り、
 *    世代数は DB_BACKUP_KEEP（既定5）まで自動で古いものを削除する
 */
function backupDatabaseOnStartup(): void {
  const databasePath = resolveDatabasePath();
  const result = backupDatabaseFile(databasePath);
  const logger = new Logger('SqliteModule');
  if (result.status === 'created') {
    logger.log(`DBバックアップを取得しました: ${result.backupPath}`);
  } else {
    logger.log(`DBバックアップをスキップしました: ${result.reason}`);
  }
  for (const warning of result.warnings) {
    logger.warn(warning);
  }
}

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => {
        // 起動時にDBファイルのコピーを残してからTypeORMを初期化する
        backupDatabaseOnStartup();
        return {
          type: 'better-sqlite3',
          database: resolveDatabasePath(),
          entities: ENTITIES,
          // NOTE: 旧 CoreSqliteService は journalMode: 'WAL' で運用していた。
          //  @nestjs/typeorm の sqlite ドライバは WAL を既定値として有効にするため、
          //  明示的な指定は不要（未対応のオプションとしてエラーになる場合に備えて削除）
          // 起動時に未適用のマイグレーションを実行する（issue #25）。
          // CLI（data-source.ts）と同じ glob を使う。
          migrations: [__dirname + '/migrations/*{.ts,.js}'],
          migrationsRun: true,
          synchronize: resolveSynchronize(), // DB_SYNCHRONIZE=true 明示時のみ自動同期（既定は無効）
        };
      },
    }),
    // @InjectRepository(...) が解決できるようリポジトリを各 feature モジュールへ公開する
    TypeOrmModule.forFeature(ENTITIES),
  ],
  exports: [TypeOrmModule],
})
export class SqliteModule {}
