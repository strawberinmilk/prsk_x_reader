/**
 * 既存DB（synchronize 自動生成 era）をマイグレーション管理下に取り込む baseline スクリプト。
 *
 *  synchronize: true で作られた既存DBには migrations テーブルの記録がないため、
 *  `db:migration:run` を実行すると InitialSchema が再実行されテーブル作成に失敗する。
 *  このスクリプトは InitialSchema を「適用済み」として migrations テーブルに記録するだけで、
 *  データやスキーマには一切手を入れない（データは失われない）。
 *
 *  使い方（コンテナ内で実行）:
 *    yarn db:baseline   # 既存DBに対して1回だけ実行する
 */
import { AppDataSource } from '../src/core/sqlite/data-source';

const BASELINE_TIMESTAMP = 1766500000000;
// TypeORM はマイグレーション名としてクラス名を migrations テーブルに記録する
const BASELINE_NAME = 'InitialSchema1766500000000';

async function main(): Promise<void> {
  await AppDataSource.initialize();

  // migrations テーブルが存在しなければ作成する（synchronize era のDBには存在しない）
  await AppDataSource.query(
    `CREATE TABLE IF NOT EXISTS migrations (
      id INTEGER PRIMARY KEY NOT NULL,
      timestamp BIGINT NOT NULL,
      name VARCHAR NOT NULL
    )`,
  );

  // 対象テーブルが本当に存在するか確認する。存在しないDBには migration:run を使う。
  const tableExists = await AppDataSource.query(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?`,
    ['characters'],
  );
  if (tableExists.length === 0) {
    console.error(
      'characters テーブルが見つかりません。新規DBの場合は `yarn db:migration:run` を実行してください。',
    );
    await AppDataSource.destroy();
    process.exit(1);
  }

  const applied = await AppDataSource.query(
    `SELECT timestamp, name FROM migrations WHERE name = ?`,
    [BASELINE_NAME],
  );
  if (applied.length > 0) {
    console.log(
      `InitialSchema（1766500000000-InitialSchema.ts）は適用済みとして記録されています: ${BASELINE_NAME}`,
    );
  } else {
    await AppDataSource.query(
      `INSERT INTO migrations (timestamp, name) VALUES (?, ?)`,
      [BASELINE_TIMESTAMP, BASELINE_NAME],
    );
    console.log(
      `InitialSchema（1766500000000-InitialSchema.ts）を適用済みとして記録しました（データには影響しません）: ${BASELINE_NAME}`,
    );
  }

  await AppDataSource.destroy();
}

main().catch((error) => {
  console.error('baseline に失敗しました:', error);
  process.exit(1);
});