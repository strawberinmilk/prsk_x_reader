import { request as httpRequest, IncomingMessage } from 'http';
import { request as httpsRequest } from 'https';
import { Readable } from 'stream';
import { LlmTimeoutError, resolveTimeoutMs } from './fetch-timeout';

/**
 * Node http/https モジュールベースのリクエストオプション
 * （fetch の RequestInit のうち、このヘルパーで使う部分のみ）
 */
export interface NodeRequestInit {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  signal?: AbortSignal;
}

/**
 * AbortError として扱われる中断エラーを生成する
 * @returns name が AbortError の Error
 */
function createAbortError(): Error {
  const err = new Error('The operation was aborted');
  err.name = 'AbortError';
  return err;
}

/**
 * Node の http/https モジュールでタイムアウトと外部中断を付与して送信する
 *
 * fetch（undici）を使わない理由:
 * undici は Host ヘッダーの上書きを無視し、URL から自動生成される
 * ヘッダーを常に送信する（Strata はこれを 403 bad-host で弾く）。
 * http モジュールならカスタム Host ヘッダーをそのまま送信できる。
 *
 * タイムアウトの意味は fetchWithTimeout と同じ:
 * 「レスポンスヘッダが届くまで」を監視し、ヘッダ受領後はタイマーを解除する
 * （ストリーミング中に誤って切断しない）。
 * 外部 AbortSignal（例: クライアント切断）は、ヘッダ受領後でも
 * リクエストを destroy してストリームを中断させる。
 *
 * @param url リクエスト先URL
 * @param init リクエストオプション（headers に Host を含めればそのまま送信される）
 * @returns Response（body はストリーミング読める ReadableStream）
 */
export async function httpRequestWithTimeout(
  url: string,
  init: NodeRequestInit,
): Promise<Response> {
  const timeoutMs = resolveTimeoutMs();
  const target = new URL(url);
  const secure = target.protocol === 'https:';

  // 既に外部 signal が abort 済みならリクエストを送らずに中断する
  const externalSignal = init.signal;
  if (externalSignal?.aborted) {
    throw externalSignal.reason ?? createAbortError();
  }

  const req = (secure ? httpsRequest : httpRequest)({
    protocol: target.protocol,
    hostname: target.hostname,
    port: target.port || (secure ? 443 : 80),
    path: `${target.pathname}${target.search}`,
    method: init.method ?? 'GET',
    // スプレッドで複製し、呼び出し側が Host を含めればそのまま送信される
    headers: { ...init.headers },
  });

  return new Promise<Response>((resolve, reject) => {
    // 一度だけ settle するためのフラグ（多重 reject を防ぐ）
    let settled = false;
    // 意図的な中断（タイムアウト・外部 abort）が発生済みかのフラグ
    let aborted = false;
    // ヘッダ受領後の中断では、リクエストではなく response を破棄する
    let receivedRes: IncomingMessage | undefined;

    const finish = (error: Error) => {
      if (settled) return;
      settled = true;
      reject(error);
    };

    // レスポンスヘッダまでのタイムアウト（無言でハングしない）
    const timer = setTimeout(() => {
      aborted = true;
      finish(new LlmTimeoutError(timeoutMs));
      req.destroy();
    }, timeoutMs);
    // プロセス終了を妨げないようタイマーは unref する
    timer.unref?.();

    // 外部中断（クライアント切断など）: 中断理由を先に伝え、その後で破棄する
    // （destroy 由来の socket エラーが中断理由を覆さないようにする）
    const onAbort = () => {
      aborted = true;
      // signal.reason は DOMException のことがあり（instanceof Error ではない）、
      // 下流の isAbortError 判定に引っかからないため Error 型で包み直す
      const reason = externalSignal?.reason;
      finish(
        reason instanceof Error ? reason : createAbortError(),
      );
      const err = createAbortError();
      if (receivedRes) {
        // ストリーミング中なら response を破棄して reader を AbortError で中断させる
        receivedRes.destroy(err);
      } else {
        req.destroy(err);
      }
    };
    externalSignal?.addEventListener('abort', onAbort);

    req.on('error', (error) => {
      externalSignal?.removeEventListener('abort', onAbort);
      // 意図的な中断に付随する socket エラーは無視（finish 済み or 中断が主役）
      if (aborted) return;
      finish(error);
    });

    req.on('response', (res) => {
      // ヘッダ受領を確認したのでタイマーを解除する（ストリーミングを誤って切らない）
      clearTimeout(timer);
      receivedRes = res;

      // 外部中断はストリーミング中も有効のまま（切断時にストリームを中断させる）
      const cleanup = () =>
        externalSignal?.removeEventListener('abort', onAbort);
      res.on('close', cleanup);

      // IncomingMessage を web ReadableStream として Response に包む
      const body = Readable.toWeb(res) as unknown as ReadableStream<Uint8Array>;
      resolve(
        new Response(body, {
          status: res.statusCode ?? 200,
          statusText: res.statusMessage ?? '',
          headers: res.headers as HeadersInit,
        }),
      );
    });

    if (init.body !== undefined) {
      req.write(init.body);
    }
    req.end();
  });
}