import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * カンバセーションを永続化する TypeORM エンティティ
 * 旧 conversations テーブル（id, character_id, created_at）と互換
 */
@Entity('conversations')
export class ConversationEntity {
  /** カンバセーションID（UUID） */
  @PrimaryColumn({ type: 'text' })
  id!: string;

  /** 対象キャラクターID */
  @Index()
  @Column({ name: 'character_id', type: 'text' })
  characterId!: string;

  /** 作成日時（epoch ミリ秒） */
  @Column({ name: 'created_at', type: 'integer' })
  createdAt!: number;
}
