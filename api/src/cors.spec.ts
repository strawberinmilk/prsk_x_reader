import { resolveCorsOrigins } from './cors';

describe('resolveCorsOrigins', () => {
  afterEach(() => {
    delete process.env.CORS_ORIGIN;
  });

  it('環境変数が未設定なら "*"（現行互換）を返す', () => {
    expect(resolveCorsOrigins({})).toBe('*');
  });

  it('空文字または空白のみなら "*" を返す', () => {
    expect(resolveCorsOrigins({ CORS_ORIGIN: '' })).toBe('*');
    expect(resolveCorsOrigins({ CORS_ORIGIN: '   ' })).toBe('*');
  });

  it('カンマのみなど有効なoriginを含まなければ "*" を返す', () => {
    expect(resolveCorsOrigins({ CORS_ORIGIN: ',' })).toBe('*');
    expect(resolveCorsOrigins({ CORS_ORIGIN: ' , , ' })).toBe('*');
  });

  it('単一のoriginを指定するとそのoriginのみの配列を返す', () => {
    expect(resolveCorsOrigins({ CORS_ORIGIN: 'http://localhost:5173' })).toEqual(['http://localhost:5173']);
  });

  it('カンマ区切りで複数originを指定できます', () => {
    expect(resolveCorsOrigins({ CORS_ORIGIN: 'http://localhost:5173,https://example.com' })).toEqual([
      'http://localhost:5173',
      'https://example.com',
    ]);
  });

  it('前後の空白は除去し、空要素は無視する', () => {
    expect(resolveCorsOrigins({ CORS_ORIGIN: ' https://example.com , http://localhost:3000, ' })).toEqual([
      'https://example.com',
      'http://localhost:3000',
    ]);
  });

  it('明示的な "*" はそのまま返す', () => {
    expect(resolveCorsOrigins({ CORS_ORIGIN: '*' })).toBe('*');
  });

  it('環境変数から解決できる', () => {
    process.env.CORS_ORIGIN = 'http://localhost:3000';
    expect(resolveCorsOrigins()).toEqual(['http://localhost:3000']);
  });

  it('既定設定（未設定）では mock UI からのアクセスを壊さない "*" のまま', () => {
    // ローカルの mock UI（http://localhost:3000 へfetch）は既定設定で引き続きアクセス可能
    expect(resolveCorsOrigins()).toBe('*');
  });
});