import { IsArray, IsNotEmpty, IsString } from 'class-validator';

/**
 * キャラクター作成リクエストの DTO
 * POST /characters の @Body で使用する
 */
export class CharacterCreateDto {
  /** キャラクターID（必須・空文字は不可） */
  @IsNotEmpty({ message: 'id は必須です。' })
  @IsString()
  id!: string;

  /** 表示名（必須・空文字は不可） */
  @IsNotEmpty({ message: 'name は必須です。' })
  @IsString()
  name!: string;

  /** プロンプト本文（必須・空文字は不可） */
  @IsNotEmpty({ message: 'prompt は必須です。' })
  @IsString()
  prompt!: string;

  /** 参照するコンテキストIDのリスト（配列でなければ不可・要素は文字列） */
  @IsArray({ message: 'contextIds は配列である必要があります。' })
  @IsString({ each: true, message: 'contextIds の要素は文字列である必要があります。' })
  contextIds!: string[];
}

/**
 * キャラクター更新リクエストの DTO
 * PUT /characters/:id の @Body で使用する（id はパスパラメータで指定）
 */
export class CharacterUpdateDto {
  /** 表示名（必須・空文字は不可） */
  @IsNotEmpty({ message: 'name は必須です。' })
  @IsString()
  name!: string;

  /** プロンプト本文（必須・空文字は不可） */
  @IsNotEmpty({ message: 'prompt は必須です。' })
  @IsString()
  prompt!: string;

  /** 参照するコンテキストIDのリスト（配列でなければ不可・要素は文字列） */
  @IsArray({ message: 'contextIds は配列である必要があります。' })
  @IsString({ each: true, message: 'contextIds の要素は文字列である必要があります。' })
  contextIds!: string[];
}
