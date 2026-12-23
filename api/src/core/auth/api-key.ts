/**
 * APIキー認証の設定を環境変数から解決するユーティリティ（issue #27）
 *
 * 背景: 認証なしで全APIが叩けるため、外部公開（Discord連携・Tunnel）の
 *  前提として最小のAPIキー認証を入れる。
 *  API_KEY 環境変数が設定されている時だけ認証を有効化し、
 *  未設定時は現行通り素通しにする（ローカルの mock UI を壊さない）。
 *
 *  - 未設定・空文字（前後の空白のみ）: 認証無効
 *  - 指定時: `x-api-key` ヘッダの値が一致する場合のみ認証成功
 *
 * 注意: キーの値はログやエラーメッセージに含めない。
 */
const API_KEY_ENV = 'API_KEY';
const API_KEY_HEADER = 'x-api-key';

/** 認証を有効にするためのヘッダ名 */
export const API_KEY_HEADER_NAME = API_KEY_HEADER;

/**
 * API_KEY 環境変数から設定されているキーを解決する
 * @param env 参照する環境変数（テスト差し替え用）
 * @returns 設定時のみキー（前後の空白を除去）。未設定時は null
 */
export function resolveApiKey(
  env: Record<string, string | undefined> = process.env,
): string | null {
  const raw = env[API_KEY_ENV];
  if (raw === undefined) {
    return null;
  }
  const key = raw.trim();
  return key === '' ? null : key;
}

/**
 * 認証が有効かどうか
 * @param env 参照する環境変数（テスト差し替え用）
 */
export function isAuthEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return resolveApiKey(env) !== null;
}