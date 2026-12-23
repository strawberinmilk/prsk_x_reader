import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class ChatRequestDto {
  /** チャットメッセージ（必須・空文字は不可） */
  @IsNotEmpty({ message: 'message は必須です。' })
  message!: string;

  /** 対象キャラクターID（任意。指定時は文字列） */
  @IsOptional()
  @IsString()
  characterId?: string;

  /** 会話ID（任意。指定時は文字列） */
  @IsOptional()
  @IsString()
  conversationId?: string;
}