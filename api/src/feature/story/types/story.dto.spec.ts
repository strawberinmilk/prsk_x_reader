import { ArgumentMetadata, BadRequestException, ValidationPipe } from '@nestjs/common';
import { GenerateStoryRequestDto } from './story.dto';

describe('GenerateStoryRequestDto', () => {
  const pipe = new ValidationPipe({ transform: true });
  const metadata: ArgumentMetadata = { type: 'body', metatype: GenerateStoryRequestDto };

  describe('正常系', () => {
    it('characterIds と prompt をそのまま通す', async () => {
      const payload = { characterIds: ['c1', 'c2'], prompt: '物語を書いて' };
      const result = await pipe.transform(payload, metadata);
      expect(result).toBeInstanceOf(GenerateStoryRequestDto);
      expect(result.characterIds).toEqual(['c1', 'c2']);
      expect(result.prompt).toBe('物語を書いて');
    });

    it('characterIds が空配列でも通す', async () => {
      const payload = { characterIds: [], prompt: '物語を書いて' };
      const result = await pipe.transform(payload, metadata);
      expect(result).toBeInstanceOf(GenerateStoryRequestDto);
    });

    it('contextIds が指定されるとそのまま通す', async () => {
      const payload = {
        characterIds: ['c1'],
        prompt: '物語を書いて',
        contextIds: ['ctx1', 'ctx2'],
      };
      const result = await pipe.transform(payload, metadata);
      expect(result.contextIds).toEqual(['ctx1', 'ctx2']);
    });

    it('contextIds が未指定でも通る', async () => {
      const payload = { characterIds: ['c1'], prompt: '物語を書いて' };
      const result = await pipe.transform(payload, metadata);
      expect(result.contextIds).toBeUndefined();
    });
  });

  describe('必須フィールド', () => {
    it('characterIds が欠けていると 400 になる', async () => {
      const payload = { prompt: '物語を書いて' };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });

    it('prompt が欠けていると 400 になる', async () => {
      const payload = { characterIds: ['c1'] };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });
  });

  describe('型', () => {
    it('characterIds が配列でないと 400 になる', async () => {
      const payload = { characterIds: 'c1', prompt: '物語を書いて' };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });

    it('characterIds の要素が文字列でないと 400 になる', async () => {
      const payload = { characterIds: [1], prompt: '物語を書いて' };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });

    it('prompt が数値だと 400 になる', async () => {
      const payload = { characterIds: ['c1'], prompt: 42 };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });

    it('contextIds が配列でないと 400 になる', async () => {
      const payload = {
        characterIds: ['c1'],
        prompt: '物語を書いて',
        contextIds: 'ctx1',
      };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });

    it('contextIds の要素が文字列でないと 400 になる', async () => {
      const payload = {
        characterIds: ['c1'],
        prompt: '物語を書いて',
        contextIds: [1],
      };
      await expect(pipe.transform(payload, metadata)).rejects.toThrow(BadRequestException);
    });
  });
});