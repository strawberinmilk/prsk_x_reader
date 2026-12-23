import { ArgumentMetadata, BadRequestException, ValidationPipe } from '@nestjs/common';
import { CharacterCreateDto, CharacterUpdateDto } from './character.dto';

describe('CharacterCreateDto', () => {
  const pipe = new ValidationPipe({ transform: true });
  const metadata: ArgumentMetadata = { type: 'body', metatype: CharacterCreateDto };

  describe('正常系', () => {
    it('キャラクター作成の必須フィールドをそのまま通す（mock UI の送信形式）', async () => {
      const payload = { id: 'c1', name: '主人公', prompt: '説明', contextIds: ['ctx1', 'ctx2'] };
      const result = await pipe.transform(payload, metadata);
      expect(result).toBeInstanceOf(CharacterCreateDto);
      expect(result.id).toBe('c1');
      expect(result.contextIds).toEqual(['ctx1', 'ctx2']);
    });

    it('contextIds が空配列でも通す', async () => {
      const payload = { id: 'c1', name: '主人公', prompt: '説明', contextIds: [] };
      const result = await pipe.transform(payload, metadata);
      expect(result).toBeInstanceOf(CharacterCreateDto);
      expect(result.contextIds).toEqual([]);
    });
  });

  describe('必須フィールド', () => {
    it('id が欠けていると 400 になる', async () => {
      const payload = { name: '主人公', prompt: '説明', contextIds: [] };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });

    it('name が欠けていると 400 になる', async () => {
      const payload = { id: 'c1', prompt: '説明', contextIds: [] };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });

    it('prompt が欠けていると 400 になる', async () => {
      const payload = { id: 'c1', name: '主人公', contextIds: [] };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });

    it('contextIds が欠けていると 400 になる', async () => {
      const payload = { id: 'c1', name: '主人公', prompt: '説明' };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });
  });

  describe('型', () => {
    it('contextIds が配列でないと 400 になる', async () => {
      const payload = { id: 'c1', name: '主人公', prompt: '説明', contextIds: 'ctx1' };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });

    it('name が数値だと 400 になる', async () => {
      const payload = { id: 'c1', name: 1, prompt: '説明', contextIds: [] };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });

    it('contextIds の要素が文字列でないと 400 になる', async () => {
      const payload = { id: 'c1', name: '主人公', prompt: '説明', contextIds: [1] };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });
  });
});

describe('CharacterUpdateDto', () => {
  const pipe = new ValidationPipe({ transform: true });
  const metadata: ArgumentMetadata = { type: 'body', metatype: CharacterUpdateDto };

  describe('正常系', () => {
    it('更新用ペイロード（id を含まない mock UI の送信形式）を通す', async () => {
      const payload = { name: '名前変更', prompt: '説明変更', contextIds: ['ctx1'] };
      const result = await pipe.transform(payload, metadata);
      expect(result).toBeInstanceOf(CharacterUpdateDto);
      expect(result.name).toBe('名前変更');
    });
  });

  describe('必須フィールド', () => {
    it('name が欠けていると 400 になる', async () => {
      const payload = { prompt: '説明', contextIds: [] };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });

    it('prompt が欠けていると 400 になる', async () => {
      const payload = { name: '名前', contextIds: [] };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });

    it('contextIds が欠けていると 400 になる', async () => {
      const payload = { name: '名前', prompt: '説明' };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });
  });

  describe('型', () => {
    it('contextIds が配列でないと 400 になる', async () => {
      const payload = { name: '名前', prompt: '説明', contextIds: {} };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });
  });
});