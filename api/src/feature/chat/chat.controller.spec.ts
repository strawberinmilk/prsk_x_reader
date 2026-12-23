import { Test, TestingModule } from '@nestjs/testing';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { ConversationService } from 'src/core/conversation/conversation.service';
import { StreamEventType } from 'src/core/llm/types/stream-event';
import type { Request as ExpressRequest } from 'express';
import type { Response as ExpressResponse } from 'express';
import { ChatRequestDto } from './types/chat.dto';

/**
 * SSE 応答を模した疑似 Response。
 * close イベントの発火と write を記録して検証に使う。
 */
function createFakeResponse() {
  const listeners: Record<string, Array<() => void>> = {};
  const writes: string[] = [];
  const res = {
    on(event: string, callback: () => void) {
      (listeners[event] ??= []).push(callback);
      return res;
    },
    setHeader: jest.fn(),
    flushHeaders: jest.fn(),
    write(chunk: string) {
      writes.push(chunk as string);
      return true;
    },
    end: jest.fn(),
    writableEnded: false,
    destroyed: false,
    emit(event: string) {
      for (const callback of listeners[event] ?? []) {
        callback();
      }
    },
    writes,
  };
  return res;
}

describe('ChatController', () => {
  let controller: ChatController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ChatController],
      providers: [
        {
          provide: ChatService,
          useValue: {},
        },
        {
          provide: ConversationService,
          useValue: {},
        },
      ],
    }).compile();

    controller = module.get<ChatController>(ChatController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('SSE ストリーミングとクライアント切断', () => {
    const dto = {
      message: 'こんにちは',
    } as unknown as ChatRequestDto;

    /** chatStream のモックを差し込んだ Controller を生成する */
    function buildControllerWithChatStream(
      chatStream: jest.Mock,
    ): ChatController {
      return new ChatController({ chatStream } as unknown as ChatService);
    }

    it('正常完了時は Done イベントを送ってストリームを閉じる', async () => {
      const res = createFakeResponse();
      const chatStream = jest.fn(
        async (_request: ExpressRequest, onEvent: (event: object) => void) => {
          onEvent({ type: StreamEventType.Content, delta: 'llm' });
          return {
            conversationId: 'conv-1',
            response: {
              message: { role: 'assistant', content: 'llm応答' },
              model: 'test-model',
            },
          };
        },
      );
      const target = buildControllerWithChatStream(chatStream);

      await target.chat(dto, res as unknown as ExpressResponse);

      // 統計イベントと Done イベントが書き込まれている
      expect(res.writes).toHaveLength(2);
      const doneEvent = JSON.parse(
        res.writes[1].replace(/^data: /, '').trim(),
      ) as { type: string; conversationId: string };
      expect(doneEvent.type).toBe(StreamEventType.Done);
      expect(doneEvent.conversationId).toBe('conv-1');
      expect(res.end).toHaveBeenCalledTimes(1);
    });

    it('クライアント切断時、chatStream には abort 済みの AbortSignal が渡される', async () => {
      const res = createFakeResponse();
      let capturedSignal: AbortSignal | undefined;
      const chatStream = jest.fn(
        async (
          _request: ExpressRequest,
          _onEvent: (event: object) => void,
          signal?: AbortSignal,
        ) => {
          capturedSignal = signal;
          // LLM 生成中にクライアントが切断した状況を模す
          res.emit('close');
          // 切断検知時点で signal は abort 済みであるはず
          return { conversationId: 'conv-1', response: null };
        },
      );
      const target = buildControllerWithChatStream(chatStream);

      await target.chat(dto, res as unknown as ExpressResponse);

      expect(chatStream).toHaveBeenCalledTimes(1);
      expect(capturedSignal).toBeDefined();
      expect(capturedSignal?.aborted).toBe(true);
      // 切断済みなので SSE は書き込まれない
      expect(res.writes).toHaveLength(0);
    });

    it('切断による中断（AbortError）では Error イベントを送らない', async () => {
      const res = createFakeResponse();
      const chatStream = jest.fn(
        async (
          _request: ExpressRequest,
          _onEvent: (event: object) => void,
          signal?: AbortSignal,
        ) => {
          // close 検知 → abort → LLM 側が AbortError を投げる状況を模す
          res.emit('close');
          throw Object.assign(new Error('The user aborted a request'), {
            name: 'AbortError',
          });
        },
      );
      const target = buildControllerWithChatStream(chatStream);

      await target.chat(dto, res as unknown as ExpressResponse);

      // 書き込み先が既にいないので、書き込みもストリームクローズも発生しない
      expect(res.writes).toHaveLength(0);
      expect(res.end).not.toHaveBeenCalled();
    });

    it('切断以外のエラーでは Error イベントを送る', async () => {
      const res = createFakeResponse();
      const chatStream = jest.fn(
        async () => {
          throw new Error('LLM呼び出しに失敗しました');
        },
      );
      const target = buildControllerWithChatStream(chatStream);

      await target.chat(dto, res as unknown as ExpressResponse);

      expect(res.writes).toHaveLength(1);
      const errorEvent = JSON.parse(
        res.writes[0].replace(/^data: /, '').trim(),
      ) as { type: string; error: string };
      expect(errorEvent.type).toBe(StreamEventType.Error);
      expect(errorEvent.error).toBe('LLM呼び出しに失敗しました');
      expect(res.end).toHaveBeenCalledTimes(1);
    });
  });
});
