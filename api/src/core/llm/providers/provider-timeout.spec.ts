import { BadRequestException } from '@nestjs/common';
import { createServer, Server } from 'http';
import { AddressInfo } from 'net';
import { StrataProvider } from './strata.provider';
import { OllamaProvider } from './ollama.provider';
import { ChatRole, ChatMessage } from '../types/chat-message';

/**
 * LLM provider のリクエストタイムアウトの統合的な挙動を確認するテスト
 * - OllamaProvider: fetch をモックし、タイムアウト時に分かりやすいエラーになることを検証する
 * - StrataProvider: fetch（undici）は Host ヘッダーの上書きを無視するため
 *   http モジュールベースで送信している（http-request.ts）。fetch モックでは
 *   検証できないため、実ローカルサーバに対して検証する
 */
describe('LLM provider timeout', () => {
  const originalFetch = global.fetch;

  let strataServer: Server;
  // Strata 代替サーバに届いたリクエスト数（「送られない」検証用）
  let strataRequests = 0;

  afterEach(async () => {
    global.fetch = originalFetch;
    delete process.env.LLM_TIMEOUT_MS;
    delete process.env.STRATA_BASE_URL;
    strataRequests = 0;
    if (strataServer) {
      await new Promise<void>((resolve) => strataServer.close(() => resolve()));
      strataServer = undefined!;
    }
  });

  /**
   * Strata 代わりに使う「応答しないローカルサーバ」を起動し、ベースURLを返す
   * @returns http://127.0.0.1:<port> 形式のベースURL
   */
  async function startHangingStrataServer(): Promise<string> {
    strataServer = createServer(() => {
      strataRequests++;
      // 応答しない（LLMが無期限に固まるケースを模す）
    });
    await new Promise<void>((resolve) =>
      strataServer.listen(0, '127.0.0.1', resolve),
    );
    const { port } = strataServer.address() as AddressInfo;
    return `http://127.0.0.1:${port}`;
  }

  /**
   * abort されるまで解決しない fetch（＝LLMが無期限に固まるケース）を模す
   */
  function mockHangingFetch(): {
    mock: jest.Mock;
    signalAborted: () => boolean;
  } {
    let aborted = false;
    const mock = jest.fn((_url: string, init: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => {
          aborted = true;
          reject(new Error('The operation was aborted'));
        });
      });
    });
    global.fetch = mock as unknown as typeof global.fetch;
    return { mock, signalAborted: () => aborted };
  }

  const messages: ChatMessage[] = [
    { role: ChatRole.User, content: 'こんにちは' },
  ];

  describe('StrataProvider.chat', () => {
    it('should throw BadRequestException with timeout message when the server hangs', async () => {
      process.env.LLM_TIMEOUT_MS = '10';
      process.env.STRATA_BASE_URL = await startHangingStrataServer();

      const provider = new StrataProvider();

      await expect(provider.chat(messages)).rejects.toThrow(
        new BadRequestException('LLM request timed out after 10ms'),
      );
    });
  });

  describe('OllamaProvider.chat', () => {
    it('should throw BadRequestException with timeout message when fetch hangs', async () => {
      process.env.LLM_TIMEOUT_MS = '10';
      mockHangingFetch();

      const provider = new OllamaProvider();

      await expect(provider.chat(messages)).rejects.toThrow(
        new BadRequestException('LLM request timed out after 10ms'),
      );
    });
  });

  describe('StrataProvider.chatStream', () => {
    it('should emit an Error event and throw when the server hangs', async () => {
      process.env.LLM_TIMEOUT_MS = '10';
      process.env.STRATA_BASE_URL = await startHangingStrataServer();

      const provider = new StrataProvider();
      const events: Array<{ type: string; error?: string }> = [];
      const callback = (event: { type: string; error?: string }) => {
        events.push(event);
      };

      await expect(provider.chatStream(messages, callback)).rejects.toThrow(
        'LLM request timed out after 10ms',
      );
      // ストリーミング経路でも Error イベントに分かりやすいメッセージが流れる
      expect(events).toContainEqual({
        type: 'error',
        error: 'LLM request timed out after 10ms',
      });
    });
  });

  describe('OllamaProvider.chatStream', () => {
    it('should emit an Error event and throw when fetch hangs', async () => {
      process.env.LLM_TIMEOUT_MS = '10';
      mockHangingFetch();

      const provider = new OllamaProvider();
      const events: Array<{ type: string; error?: string }> = [];
      const callback = (event: { type: string; error?: string }) => {
        events.push(event);
      };

      await expect(provider.chatStream(messages, callback)).rejects.toThrow(
        'LLM request timed out after 10ms',
      );
      expect(events).toContainEqual({
        type: 'error',
        error: 'LLM request timed out after 10ms',
      });
    });
  });

  /**
   * fetch の abort を AbortError として reject するモック
   * （クライアント切断を模す。実 fetch の abort 挙動に合わせる）
   */
  function mockAbortingFetch(): {
    mock: jest.Mock;
    signalAborted: () => boolean;
  } {
    let aborted = false;
    const mock = jest.fn((_url: string, init: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => {
          aborted = true;
          const err = new Error('The user aborted a request');
          err.name = 'AbortError';
          reject(err);
        });
      });
    });
    global.fetch = mock as unknown as typeof global.fetch;
    return { mock, signalAborted: () => aborted };
  }

  describe('StrataProvider.chatStream abort', () => {
    it('should not send a request when the signal is already aborted', async () => {
      process.env.STRATA_BASE_URL = await startHangingStrataServer();

      const provider = new StrataProvider();
      const controller = new AbortController();
      controller.abort(new Error('client disconnected'));

      await expect(
        provider.chatStream(messages, () => {}, controller.signal),
      ).rejects.toThrow('client disconnected');

      // 切断済みならリクエスト自体を送らない
      expect(strataRequests).toBe(0);
    });

    it('should interrupt the underlying request when the signal aborts mid-flight', async () => {
      // タイムアウトより先に外部 abort されるよう長めにする
      process.env.LLM_TIMEOUT_MS = '10000';
      process.env.STRATA_BASE_URL = await startHangingStrataServer();

      const provider = new StrataProvider();
      const controller = new AbortController();
      const events: Array<{ type: string; error?: string }> = [];
      const callback = (event: { type: string; error?: string }) => {
        events.push(event);
      };

      const pending = provider.chatStream(messages, callback, controller.signal);
      // リクエスト送信まで signal が届くのを待ってから切断する
      await new Promise((resolve) => setImmediate(resolve));
      controller.abort();

      await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
      // クライアント切断時は Error イベントも流さない
      expect(events).toEqual([]);
    });
  });

  describe('OllamaProvider.chatStream abort', () => {
    it('should not call fetch when the signal is already aborted', async () => {
      const { mock } = mockAbortingFetch();

      const provider = new OllamaProvider();
      const controller = new AbortController();
      controller.abort(new Error('client disconnected'));

      await expect(
        provider.chatStream(messages, () => {}, controller.signal),
      ).rejects.toThrow('client disconnected');

      // 切断済みならリクエスト自体を送らない
      expect(mock).not.toHaveBeenCalled();
    });

    it('should abort the underlying fetch when the signal aborts mid-flight', async () => {
      // タイムアウトより先に外部 abort されるよう長めにする
      process.env.LLM_TIMEOUT_MS = '10000';
      const { mock, signalAborted } = mockAbortingFetch();

      const provider = new OllamaProvider();
      const controller = new AbortController();
      const events: Array<{ type: string; error?: string }> = [];
      const callback = (event: { type: string; error?: string }) => {
        events.push(event);
      };

      const pending = provider.chatStream(messages, callback, controller.signal);
      // fetch まで signal が届くのを待ってから切断する
      await new Promise((resolve) => setImmediate(resolve));
      controller.abort();

      await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
      // fetch の signal まで abort が伝播している
      expect(signalAborted()).toBe(true);
      // クライアント切断時は Error イベントも流さない
      expect(events).toEqual([]);
    });
  });
});
