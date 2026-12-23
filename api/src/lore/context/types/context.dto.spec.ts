import { ArgumentMetadata, BadRequestException, ValidationPipe } from '@nestjs/common';
import { ContextCreateDto, ContextUpdateDto } from './context.dto';

describe('ContextCreateDto', () => {
  const pipe = new ValidationPipe({ transform: true });
  const metadata: ArgumentMetadata = { type: 'body', metatype: ContextCreateDto };

  describe('正常系', () => {
    it('コンテキスト作成の必須フィールドをそのまま通す（mock UI の送信形式）', async () => {
      const payload = { id: 'ctx1', name: '設定', content: '本文' };
      const result = await pipe.transform(payload, metadata);
      expect(result).toBeInstanceOf(ContextCreateDto);
      expect(result.id).toBe('ctx1');
      expect(result.content).toBe('本文');
    });
  });

  describe('必須フィールド', () => {
    it('id が欠けていると 400 になる', async () => {
      const payload = { name: '設定', content: '本文' };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });

    it('name が欠けていると 400 になる', async () => {
      const payload = { id: 'ctx1', content: '本文' };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });

    it('content が欠けていると 400 になる', async () => {
      const payload = { id: 'ctx1', name: '設定' };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });
  });

  describe('型', () => {
    it('content が数値だと 400 になる', async () => {
      const payload = { id: 'ctx1', name: '設定', content: 123 };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });

    it('name が真偽値だと 400 になる', async () => {
      const payload = { id: 'ctx1', name: true, content: '本文' };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });
  });
});

describe('ContextUpdateDto', () => {
  const pipe = new ValidationPipe({ transform: true });
  const metadata: ArgumentMetadata = { type: 'body', metatype: ContextUpdateDto };

  describe('正常系', () => {
    it('更新用ペイロード（id を含まない mock UI の送信形式）を通す', async () => {
      const payload = { name: '名前変更', content: '本文変更' };
      const result = await pipe.transform(payload, metadata);
      expect(result).toBeInstanceOf(ContextUpdateDto);
      expect(result.name).toBe('名前変更');
    });
  });

  describe('必須フィールド', () => {
    it('name が欠けていると 400 になる', async () => {
      const payload = { content: '本文' };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });

    it('content が欠けていると 400 になる', async () => {
      const payload = { name: '名前' };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });
  });

  describe('型', () => {
    it('name が配列だと 400 になる', async () => {
      const payload = { name: ['a'], content: '本文' };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });
  });
});