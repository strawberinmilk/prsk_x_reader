import { UnauthorizedException } from '@nestjs/common';
import { ApiKeyGuard } from './api-key.guard';

/** 疑似的な ExecutionContext（HTTPリクエストのヘッダのみ） */
function createContext(headers: Record<string, string>) {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ headers }),
    }),
  } as unknown as Parameters<ApiKeyGuard['canActivate']>[0];
}

describe('ApiKeyGuard', () => {
  const guard = new ApiKeyGuard();

  afterEach(() => {
    delete process.env.API_KEY;
  });

  describe('認証無効（API_KEY 未設定）', () => {
    it('ヘッダがなくても素通しする', () => {
      expect(guard.canActivate(createContext({}))).toBe(true);
    });

    it('何かが送られてきても素通しする', () => {
      expect(guard.canActivate(createContext({ 'x-api-key': 'anything' }))).toBe(true);
    });
  });

  describe('認証有効（API_KEY 設定時）', () => {
    beforeEach(() => {
      process.env.API_KEY = 'secret-key';
    });

    it('一致するキーがあれば許可する', () => {
      expect(guard.canActivate(createContext({ 'x-api-key': 'secret-key' }))).toBe(true);
    });

    it('キーが異なる場合は 401', () => {
      expect(() => guard.canActivate(createContext({ 'x-api-key': 'wrong-key' }))).toThrow(
        UnauthorizedException,
      );
    });

    it('キーが部分的に一致しても 401', () => {
      expect(() => guard.canActivate(createContext({ 'x-api-key': 'secret' }))).toThrow(
        UnauthorizedException,
      );
    });

    it('ヘッダ欠落は 401', () => {
      expect(() => guard.canActivate(createContext({}))).toThrow(UnauthorizedException);
    });

    it('401のメッセージにキーの値を含めない', () => {
      try {
        guard.canActivate(createContext({ 'x-api-key': 'wrong-key' }));
        fail('UnauthorizedException が送出されるはず');
      } catch (error) {
        expect((error as UnauthorizedException).message).not.toContain('secret-key');
        expect((error as UnauthorizedException).message).not.toContain('wrong-key');
      }
    });
  });
});
