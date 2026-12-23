import { IsArray, IsNotEmpty, IsString } from 'class-validator';

/**
 * 物語生成リクエストの DTO
 * POST /story/generate の @Body で使用する
 */
export class GenerateStoryRequestDto {
  /** 対象キャラクターIDのリスト（配列でなければ不可・要素は文字列） */
  @IsArray({ message: 'characterIds は配列である必要があります。' })
  @IsString({ each: true, message: 'characterIds の要素は文字列である必要があります。' })
  characterIds!: string[];

  /** ユーザープロンプト（必須・空文字は不可） */
  @IsNotEmpty({ message: 'prompt は必須です。' })
  @IsString()
  prompt!: string;
}
