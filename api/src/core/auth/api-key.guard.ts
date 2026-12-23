import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { API_KEY_HEADER_NAME, resolveApiKey } from './api-key';

/**
 * APIキー認証のguard（issue #27）
 *
 * - API_KEY 環境変数が未設定（または空）なら常に許可（現行互換）
 * - 設定時は `x-api-key` ヘッダの値が一致する場合のみ許可
 * - ヘッダの欠落・不一致は 401 を返す
 *
 * キーの値そのものはエラーメッセージやログに含めない。
 */
@Injectable()
export class ApiKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const expected = resolveApiKey();
    // 認証無効（API_KEY 未設定）時は素通し
    if (expected === null) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const provided = request.headers[API_KEY_HEADER_NAME] as string | undefined;
    if (provided === undefined || !isSameKey(expected, provided)) {
      throw new UnauthorizedException('Invalid or missing API key');
    }
    return true;
  }
}

/**
 * 受け取ったキーが期待値と一致するか（長さが違う場合は短絡しないよう比較を続行）
 * @param expected 環境変数で設定されたキー
 * @param provided リクエストヘッダで受け取ったキー
 */
function isSameKey(expected: string, provided: string): boolean {
  const expectedBuffer = Buffer.from(expected);
  const providedBuffer = Buffer.from(provided.trim());
  if (expectedBuffer.length !== providedBuffer.length) {
    return false;
  }
  return timingSafeEqual(expectedBuffer, providedBuffer);
}