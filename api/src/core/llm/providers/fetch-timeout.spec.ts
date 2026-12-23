import {
  LlmTimeoutError,
  resolveTimeoutMs,
  fetchWithTimeout,
} from './fetch-timeout';

describe('fetch-timeout', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    delete process.env.LLM_TIMEOUT_MS;
  });

  describe('resolveTimeoutMs', () => {
    it('should return the default (60000ms) when LLM_TIMEOUT_MS is unset', () => {
      expect(resolveTimeoutMs()).toBe(60_000);
    });

    it('should return the env value when LLM_TIMEOUT_MS is a positive number', () => {
      process.env.LLM_TIMEOUT_MS = '1500';
      expect(resolveTimeoutMs()).toBe(1500);
    });

    it('should fall back to the default for invalid values', () => {
      process.env.LLM_TIMEOUT_MS = 'abc';
      expect(resolveTimeoutMs()).toBe(60_000);

      process.env.LLM_TIMEOUT_MS = '-5';
      expect(resolveTimeoutMs()).toBe(60_000);

      process.env.LLM_TIMEOUT_MS = '';
      expect(resolveTimeoutMs()).toBe(60_000);
    });
  });

  describe('fetchWithTimeout', () => {
    it('should return the response when fetch resolves in time', async () => {
      const response = new Response('ok', { status: 200 });
      const fetchMock = jest.fn().mockResolvedValue(response);
      global.fetch = fetchMock as unknown as typeof global.fetch;

      const result = await fetchWithTimeout('http://example.test/api', {
        method: 'POST',
        body: '{}',
      });

      expect(result).toBe(response);
      // fetch には AbortController の signal が渡されている
      expect(fetchMock.mock.calls[0][1]).toMatchObject({
        method: 'POST',
        body: '{}',
        signal: expect.any(AbortSignal),
      });
      // ヘッダ受領後の signal は abort されていない
      // （ストリーミング中に誤って切れない）
      expect(fetchMock.mock.calls[0][1].signal?.aborted).toBe(false);
    });

    it('should throw LlmTimeoutError with a clear message when fetch hangs', async () => {
      process.env.LLM_TIMEOUT_MS = '10';
      // abort されるまで解決しない fetch を模す（無言でハングするケース）
      const fetchMock = jest.fn(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener('abort', () => {
              reject(new Error('The operation was aborted'));
            });
          }),
      );
      global.fetch = fetchMock as unknown as typeof global.fetch;

      await expect(
        fetchWithTimeout('http://example.test/api', { method: 'POST' }),
      ).rejects.toThrow(
        new LlmTimeoutError(10),
      );
    });

    it('should rethrow non-timeout fetch errors as-is', async () => {
      const fetchMock = jest
        .fn()
        .mockRejectedValue(new Error('connect ECONNREFUSED'));
      global.fetch = fetchMock as unknown as typeof global.fetch;

      await expect(
        fetchWithTimeout('http://example.test/api', {}),
      ).rejects.toThrow('connect ECONNREFUSED');
    });

    describe('external AbortSignal', () => {
      it('should throw the abort reason without calling fetch when the signal is already aborted', async () => {
        const fetchMock = jest.fn().mockResolvedValue(new Response('ok'));
        global.fetch = fetchMock as unknown as typeof global.fetch;

        const controller = new AbortController();
        controller.abort(new Error('client disconnected'));

        await expect(
          fetchWithTimeout('http://example.test/api', {
            method: 'POST',
            signal: controller.signal,
          }),
        ).rejects.toThrow('client disconnected');

        // 中断済みなら fetch は実行されない
        expect(fetchMock).not.toHaveBeenCalled();
      });

      it('should pass a composed signal to fetch and not abort while the external signal is alive', async () => {
        const response = new Response('ok', { status: 200 });
        const fetchMock = jest.fn().mockResolvedValue(response);
        global.fetch = fetchMock as unknown as typeof global.fetch;

        const controller = new AbortController();

        const result = await fetchWithTimeout('http://example.test/api', {
          method: 'POST',
          signal: controller.signal,
        });

        expect(result).toBe(response);
        // タイムアウト用と外部中断用が合成された signal が渡されている
        expect(fetchMock.mock.calls[0][1]).toMatchObject({
          method: 'POST',
          signal: expect.any(AbortSignal),
        });
        expect(fetchMock.mock.calls[0][1].signal?.aborted).toBe(false);
      });

      it('should rethrow the AbortError as-is (not LlmTimeoutError) on external abort mid-flight', async () => {
        process.env.LLM_TIMEOUT_MS = '10000';
        // abort されるまで解決しないが、中断は外部 signal 起因を模す
        const fetchMock = jest.fn(
          (_url: string, init: RequestInit) =>
            new Promise((_resolve, reject) => {
              init.signal?.addEventListener('abort', () => {
                const err = new Error('The user aborted a request');
                err.name = 'AbortError';
                reject(err);
              });
            }),
        );
        global.fetch = fetchMock as unknown as typeof global.fetch;

        const controller = new AbortController();
        // 合成 signal 経由で abort が伝播するのを確認しつつ、外部 signal を abort する
        setTimeout(() => controller.abort(), 0);

        await expect(
          fetchWithTimeout('http://example.test/api', {
            method: 'POST',
            signal: controller.signal,
          }),
        ).rejects.toMatchObject({ name: 'AbortError' });
      });
    });
  });
});