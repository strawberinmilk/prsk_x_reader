import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 初期マイグレーション（ベースライン）
 *
 *  TypeORM の synchronize: true rung で暗黙的に作成されていた既存スキーマ
 *  （characters / contexts / conversations / messages）を、
 *  マイグレーション管理の起点として再現する。
 *
 *  - 新規DB: 起動時（migrationsRun）または `yarn db:migration:run` で適用され、
 *    現行スキーマが再現される
 *  - 既存DB: すでにテーブルが存在するため、`yarn db:baseline` でこの
 *    マイグレーションを「適用済み」として記録してから運用する
 *    （データは一切変更しない）
 */
export class InitialSchema1766500000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "characters" (
        "id" text NOT NULL,
        "name" text NOT NULL,
        "prompt" text NOT NULL,
        "context_ids" text NOT NULL,
        PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "contexts" (
        "id" text NOT NULL,
        "name" text NOT NULL,
        "content" text NOT NULL,
        PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "conversations" (
        "id" text NOT NULL,
        "character_id" text NOT NULL,
        "created_at" integer NOT NULL,
        PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_conversations_character_id" ON "conversations" ("character_id")
    `);

    await queryRunner.query(`
      CREATE TABLE "messages" (
        "id" integer PRIMARY KEY AUTOINCREMENT,
        "conversation_id" text NOT NULL,
        "seq" integer NOT NULL,
        "role" text NOT NULL,
        "content" text NOT NULL,
        "thinking" text
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_messages_conversation_id_seq" ON "messages" ("conversation_id", "seq")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_messages_conversation_id_seq"`);
    await queryRunner.query(`DROP TABLE "messages"`);
    await queryRunner.query(`DROP INDEX "IDX_conversations_character_id"`);
    await queryRunner.query(`DROP TABLE "conversations"`);
    await queryRunner.query(`DROP TABLE "contexts"`);
    await queryRunner.query(`DROP TABLE "characters"`);
  }
}