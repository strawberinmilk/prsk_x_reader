import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * キャラクターを永続化する TypeORM エンティティ
 * 旧 characters テーブル（id, name, prompt, context_ids）と互換
 */
@Entity('characters')
export class CharacterEntity {
  /** キャラクターID（Loreファイル名由来のスラッグ） */
  @PrimaryColumn({ type: 'text' })
  id!: string;

  /** 表示名 */
  @Column({ type: 'text' })
  name!: string;

  /** システムプロンプト（Loreファイルの内容） */
  @Column({ type: 'text' })
  prompt!: string;

  /** 参照するコンテキストIDのリスト（JSON文字列で保存） */
  @Column({ name: 'context_ids', type: 'text' })
  contextIds!: string;
}
