import { createServer, Server } from 'http';
import { AddressInfo } from 'net';
import { httpRequestWithTimeout } from './http-request';
import { LlmTimeoutError } from './fetch-timeout';

/**
 * httpRequestWithTimeout の単体テスト
 * fetch のモックではなく、実ローカル HTTP サーバに対して検証する
 * （Host ヘッダーが「実際に送信される」ことを確認するのが主眼）
 */
describe('http-request', () => {
  const originalFetch = global.fetch;

  let server: Server;

  afterEach(async () => {
    global.fetch = originalFetch;
    delete process.env.LLM_TIMEOUT_MS;
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  /**
   * リクエストヘッダをエコーするサーバを起動し、ベースURLを返す
   * @returns http://127.0.0.1:<port> 形式のベースURL
   */
  async function startEchoServer(): Promise<string> {
    server = createServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end(req.headers.host ?? '');
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    return `http://127.0.0.1:${port}`;
  }

  /**
   * 何もしない（応答しない）サーバを起動し、ベースURLを返す
   * @returns http://127.0.0.1:<port> 形式のベースURL
   */
  async function startHangingServer(): Promise<string> {
    server = createServer(() => {
      // 応答しない（LLMが無期限に固まるケースを模す）
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    return `http://127.0.0.1:${port}`;
  }

  describe('Host header', () => {
    it('should send a custom Host header as-is (undici fetch drops it)', async () => {
      const baseUrl = await startEchoServer();

      const response = await httpRequestWithTimeout(`${baseUrl}/test`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Host: 'localhost:56061',
        },
        body: '{}',
      });

      expect(response.status).toBe(200);
      // サーバが受け取った Host ヘッダーがそのまま返ってくる
      expect(await response.text()).toBe('localhost:56061');
    });

    it('should send the URL-derived Host header when none is specified', async () => {
      const baseUrl = await startEchoServer();

      const response = await httpRequestWithTimeout(`${baseUrl}/test`, {
        method: 'POST',
        body: '{}',
      });

      expect(response.status).toBe(200);
      // Host 未指定なら URL 由来のヘッダーが送られる
      const { port } = server.address() as AddressInfo;
      expect(await response.text()).toBe(`127.0.0.1:${port}`);
    });
  });

  describe('timeout', () => {
    it('should throw LlmTimeoutError with a clear message when the server hangs', async () => {
      const baseUrl = await startHangingServer();
      process.env.LLM_TIMEOUT_MS = '10';

      await expect(
        httpRequestWithTimeout(`${baseUrl}/test`, { method: 'POST' }),
      ).rejects.toThrow(new LlmTimeoutError(10));
    });
  });

  describe('external AbortSignal', () => {
    it('should throw the abort reason without sending a request when the signal is already aborted', async () => {
      const baseUrl = await startHangingServer();

      const controller = new AbortController();
      controller.abort(new Error('client disconnected'));

      await expect(
        httpRequestWithTimeout(`${baseUrl}/test`, {
          method: 'POST',
          signal: controller.signal,
        }),
      ).rejects.toThrow('client disconnected');
    });

    it('should reject with an AbortError when the signal aborts mid-flight', async () => {
      const baseUrl = await startHangingServer();
      process.env.LLM_TIMEOUT_MS = '10000';

      const controller = new AbortController();
      setTimeout(() => controller.abort(), 0);

      await expect(
        httpRequestWithTimeout(`${baseUrl}/test`, {
          method: 'POST',
          signal: controller.signal,
        }),
      ).rejects.toMatchObject({ name: 'AbortError' });
    });

    it('should interrupt the stream when the signal aborts after headers are received', async () => {
      // ヘッダを先に返し、その後ゆっくりチャンクを送るサーバ
      server = createServer((_req, res) => {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.write('chunk1\n');
        // 2チャンク目まで送らずにハングする（切断されていないと進まない）
      });
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      const { port } = server.address() as AddressInfo;

      const controller = new AbortController();
      const response = await httpRequestWithTimeout(
        `http://127.0.0.1:${port}/test`,
        { method: 'POST', signal: controller.signal },
      );

      // 最初のチャンクは読める
      const reader = response.body!.getReader();
      const first = await reader.read();
      expect(new TextDecoder().decode(first.value)).toContain('chunk1');

      // ヘッダ受領後の abort でもストリームが中断される
      controller.abort();
      await expect(reader.read()).rejects.toMatchObject({ name: 'AbortError' });
    });
  });
});