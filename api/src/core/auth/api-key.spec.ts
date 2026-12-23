import { API_KEY_HEADER_NAME, isAuthEnabled, resolveApiKey } from './api-key';

describe('resolveApiKey', () => {
  afterEach(() => {
    delete process.env.API_KEY;
  });

  it('環境変数が未設定なら null（認証無効）', () => {
    expect(resolveApiKey({})).toBeNull();
  });

  it('空文字または空白のみなら null（認証無効）', () => {
    expect(resolveApiKey({ API_KEY: '' })).toBeNull();
    expect(resolveApiKey({ API_KEY: '   ' })).toBeNull();
  });

  it('設定時は前後の空白を除去したキーを返す', () => {
    expect(resolveApiKey({ API_KEY: ' secret ' })).toBe('secret');
  });

  it('環境変数から解決できる', () => {
    process.env.API_KEY = 'test-key';
    expect(resolveApiKey()).toBe('test-key');
  });

  it('ヘッダ名は x-api-key', () => {
    expect(API_KEY_HEADER_NAME).toBe('x-api-key');
  });
});

describe('isAuthEnabled', () => {
  afterEach(() => {
    delete process.env.API_KEY;
  });

  it('未設定時は認証無効', () => {
    expect(isAuthEnabled({})).toBe(false);
    expect(isAuthEnabled({ API_KEY: '' })).toBe(false);
  });

  it('設定時は認証有効', () => {
    expect(isAuthEnabled({ API_KEY: 'secret' })).toBe(true);
  });
});
