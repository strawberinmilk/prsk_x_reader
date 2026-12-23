import { ArgumentMetadata, ValidationPipe } from '@nestjs/common';
import { BadRequestException } from '@nestjs/common';
import { ChatRequestDto } from './chat.dto';

describe('ChatRequestDto バリデーション', () => {
  // ValidationPipe を直接適用して DTO の入力検証をテストする
  const pipe = new ValidationPipe({ transform: true });
  const metadata: ArgumentMetadata = {
    type: 'body',
    metatype: ChatRequestDto,
  };

  describe('正常系', () => {
    it('message が指定されれば通る', async () => {
      const result = await pipe.transform(
        { message: 'こんにちは' },
        metadata,
      );
      expect(result).toBeInstanceOf(ChatRequestDto);
      expect(result.message).toBe('こんにちは');
    });

    it('characterId / conversationId を指定しても通る', async () => {
      const result = await pipe.transform(
        { message: 'こんにちは', characterId: 'char-1', conversationId: 'conv-1' },
        metadata,
      );
      expect(result).toBeInstanceOf(ChatRequestDto);
      expect(result.characterId).toBe('char-1');
      expect(result.conversationId).toBe('conv-1');
    });

    it('characterId / conversationId は未指定でもよい', async () => {
      const result = await pipe.transform({ message: 'こんにちは' }, metadata);
      expect(result).toBeInstanceOf(ChatRequestDto);
      expect(result.characterId).toBeUndefined();
      expect(result.conversationId).toBeUndefined();
    });
  });

  describe('message の必須チェック', () => {
    it('message が未指定なら BadRequestException(400)', async () => {
      await expect(pipe.transform({}, metadata)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('message が空文字なら BadRequestException(400)', async () => {
      await expect(pipe.transform({ message: '' }, metadata)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('characterId / conversationId の型チェック', () => {
    it('characterId が文字列でなければ BadRequestException(400)', async () => {
      await expect(
        pipe.transform({ message: 'こんにちは', characterId: 123 }, metadata),
      ).rejects.toThrow(BadRequestException);
    });

    it('conversationId が文字列でなければ BadRequestException(400)', async () => {
      await expect(
        pipe.transform(
          { message: 'こんにちは', conversationId: true },
          metadata,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });
});