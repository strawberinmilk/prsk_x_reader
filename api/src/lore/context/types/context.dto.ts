import { IsNotEmpty, IsString } from 'class-validator';

/**
 * コンテキスト作成リクエストの DTO
 * POST /contexts の @Body で使用する
 */
export class ContextCreateDto {
  /** コンテキストID（必須・空文字は不可） */
  @IsNotEmpty({ message: 'id は必須です。' })
  @IsString()
  id!: string;

  /** 表示名（必須・空文字は不可） */
  @IsNotEmpty({ message: 'name は必須です。' })
  @IsString()
  name!: string;

  /** 本文（必須・空文字は不可） */
  @IsNotEmpty({ message: 'content は必須です。' })
  @IsString()
  content!: string;
}

/**
 * コンテキスト更新リクエストの DTO
 * PUT /contexts/:id の @Body で使用する（id はパスパラメータで指定）
 */
export class ContextUpdateDto {
  /** 表示名（必須・空文字は不可） */
  @IsNotEmpty({ message: 'name は必須です。' })
  @IsString()
  name!: string;

  /** 本文（必須・空文字は不可） */
  @IsNotEmpty({ message: 'content は必須です。' })
  @IsString()
  content!: string;
}
