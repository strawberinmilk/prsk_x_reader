import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * コンテキスト（世界観設定）を永続化する TypeORM エンティティ
 * 旧 contexts テーブル（id, name, content）と互換
 */
@Entity('contexts')
export class ContextEntity {
  /** コンテキストID */
  @PrimaryColumn({ type: 'text' })
  id!: string;

  /** 表示名 */
  @Column({ type: 'text' })
  name!: string;

  /** 世界観の説明文 */
  @Column({ type: 'text' })
  content!: string;
}
