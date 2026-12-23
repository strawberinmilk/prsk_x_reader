/**
 * LLM provider の fetch にタイムアウトと外部中断を付与する共通ヘルパー
 *
 * タイムアウトは「レスポンスヘッダが届くまで」を監視する。
 * ヘッダ受領（＝ストリーミング開始）後にタイマーを解除するため、
 * 生成が続いている間は誤って切断されない。
 * 逆にいえば、ストリーミング中にサーバーが応答を停めても
 * ここでは検出しない（ストリーム全体の無活動検知はスコープ外）。
 *
 * 外部 AbortSignal（例: クライアント切断の検知）も渡せる。
 * 渡された signal は fetch の signal と合成され、abort されると
 * fetch 自体が中断される。タイムアウト起因の中断以外は
 * エラーをそのまま伝播する（LlmTimeoutError に変換しない）。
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
 * 渡された値が AbortError（中断による拒否）かどうかを判定する
 * strict モードでは catch の error が unknown になるため、型を絞ってから参照する
 * @param error catch で受け取った値
 * @returns AbortError なら true
 */
export function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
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
 * - externalSignal（クライアント切断の検知など）を渡した場合、
 *   その abort が fetch まで伝播する。abort 時のエラーはそのまま再スローする
 * @param url リクエスト先URL
 * @param init fetch に渡すオプション（init.signal は externalSignal として扱われる）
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

  const externalSignal = init.signal;

  // 既に外部 signal が abort 済みなら fetch せずに中断する
  if (externalSignal?.aborted) {
    clearTimeout(timer);
    throw externalSignal.reason ?? new Error('Aborted');
  }

  // タイムアウト用と外部中断用を1つの signal に合成する
  const signal = externalSignal
    ? AbortSignal.any([controller.signal, externalSignal])
    : controller.signal;

  try {
    const response = await fetch(url, { ...init, signal });
    // ヘッダ受領を確認したのでタイマーを解除する（ストリーミングを誤って切らない）
    clearTimeout(timer);
    return response;
  } catch (error) {
    clearTimeout(timer);
    if (controller.signal.aborted) {
      // タイムアウト起因の中断は分かりやすいエラーに変換する
      throw new LlmTimeoutError(timeoutMs);
    }
    // 外部 abort（クライアント切断など）は理由をそのまま伝播する
    throw error;
  }
}