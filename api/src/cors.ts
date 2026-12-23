/**
 * CORS の許可 origin を環境変数から解決するユーティリティ（issue #26）
 *
 * 背景: main.ts で origin: '*' が固定されており、Tunnel 等で
 *  外へ公開する前に許可 origin を制限できなかった。
 *  CORS_ORIGIN 環境変数（カンマ区切りで複数指定可）により
 *  許可 origin を制限できるようにする。
 *
 *  - 未設定・空文字: '*'（現行互換。ローカルの mock UI からのアクセスが壊れない）
 *  - 指定時: 記載された origin のみ許可（前後の空白は除去し、空要素は無視）
 */
const CORS_ORIGIN_ENV = 'CORS_ORIGIN';
const WILDCARD_ORIGIN = '*';

/**
 * NestJS の enableCors({ origin }) に渡す値を解決する
 *  - CORS_ORIGIN 未設定または空なら '*'（文字列）
 *  - 指定時はカンマ区切りを配列に分割した origin 一覧
 */
export function resolveCorsOrigins(env: Record<string, string | undefined> = process.env): string | string[] {
  const raw = env[CORS_ORIGIN_ENV];
  if (raw === undefined || raw.trim() === '') {
    return WILDCARD_ORIGIN;
  }
  const origins = raw
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin !== '');
  if (origins.length === 0) {
    return WILDCARD_ORIGIN;
  }
  // 明示的な '*' は未設定時と同じく文字列で返す（表記の一貫性）
  return origins.length === 1 && origins[0] === WILDCARD_ORIGIN ? WILDCARD_ORIGIN : origins;
}
