/**
 * LLM provider の fetch にタイムアウトを付与する共通ヘルパー
 *
 * タイムアウトは「レスポンスヘッダが届くまで」を監視する。
 * ヘッダ受領（＝ストリーミング開始）後にタイマーを解除するため、
 * 生成が続いている間は誤って切断されない。
 * 逆にいえば、ストリーミング中にサーバーが応答を停めても
 * ここでは検出しない（ストリーム全体の無活動検知はスコープ外）。
 */

/** タイムアウト未設定時の既定値（ミリ秒） */
const DEFAULT_TIMEOUT_MS = 60_000;

/** タイムアウト時に投げるエラー（分かりやすいメッセージを持つ） */
export class LlmTimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`LLM request timed out after ${timeoutMs}ms`);
    this.name = 'LlmTimeoutError';
    this.timeoutMs = timeoutMs;
  }
}

/**
 * LLMリクエストのタイムアウト（ミリ秒）を環境変数から解決する
 * LLM_TIMEOUT_MS が未設定・不正な場合は既定値を返す
 * @returns タイムアウト値（ミリ秒）
 */
export function resolveTimeoutMs(): number {
  const raw = process.env.LLM_TIMEOUT_MS;
  if (!raw) return DEFAULT_TIMEOUT_MS;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_TIMEOUT_MS;
  return parsed;
}

/**
 * タイムアウト付きで fetch を実行する
 * - レスポンスヘッダが届くまでの待ちが resolveTimeoutMs() を超えると
 *   LlmTimeoutError を投げる（無言でハングしない）
 * - ヘッダ受領後はタイマーを解除し、ストリーミング中に切らない
 * @param url リクエスト先URL
 * @param init fetch に渡すオプション（signal はここでは上書きされる）
 * @returns fetch の Response
 */
export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
): Promise<Response> {
  const timeoutMs = resolveTimeoutMs();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  // プロセス終了を妨げないようタイマーは unref する
  timer.unref?.();

  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    // ヘッダ受領を確認したのでタイマーを解除する（ストリーミングを誤って切らない）
    clearTimeout(timer);
    return response;
  } catch (error) {
    clearTimeout(timer);
    if (controller.signal.aborted) {
      throw new LlmTimeoutError(timeoutMs);
    }
    throw error;
  }
}