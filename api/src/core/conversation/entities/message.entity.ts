import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/**
 * カンバセーション内のメッセージを永続化する TypeORM エンティティ
 * 旧 messages テーブル（id, conversation_id, seq, role, content）と互換
 */
@Entity('messages')
@Index(['conversationId', 'seq'], { unique: true })
export class MessageEntity {
  /** 自動採番ID */
  @PrimaryGeneratedColumn()
  id!: number;

  /** 所属カンバセーションID */
  @Column({ name: 'conversation_id', type: 'text' })
  conversationId!: string;

  /** カンバセーション内の連番（0始まり） */
  @Column({ type: 'integer' })
  seq!: number;

  /** メッセージの役割（user / assistant / system） */
  @Column({ type: 'text' })
  role!: string;

  /** メッセージ本文 */
  @Column({ type: 'text' })
  content!: string;

  /** Thinking（推論）の内容。assistant メッセージのみ設定される */
  @Column({ name: 'thinking', type: 'text', nullable: true })
  thinking!: string | null;
}
