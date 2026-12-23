import { Body, Controller, Post, Res } from '@nestjs/common';
import type { Response as ExpressResponse } from 'express';
import { ChatService } from './chat.service';
import { ChatRequestDto } from './types/chat.dto';
import { StreamEventType } from 'src/core/llm/types/stream-event';

@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  /**
   * 一対一チャット（ストリーミング）
   * Server-Sent Events (text/event-stream) で断片を順に配信する
   * @param data ChatRequestDto
   * @param res Express の Response（SSE として直接書き出す）
   */
  @Post('message')
  async chat(@Body() data: ChatRequestDto, @Res() res: ExpressResponse) {
    // クライアント切断時に LLM 生成を中止するための AbortController
    const abortController = new AbortController();

    // クライアント切断（close イベント）を検知して LLM 生成を中断する
    // ※正常に完了した場合にも発火するが、その場合は生成が既に終わっている
    res.on('close', () => {
      abortController.abort();
    });

    // クライアントへ SSE として応答ストリームを書き出すための準備
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    // リバースプロキシのバッファリングを無効化
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    const { chatService } = this;

    // 切断済み・書き込み終了のときは書き込まない（既クローズへの write を防ぐ）
    const send = (event: object) => {
      if (res.writableEnded || res.destroyed || abortController.signal.aborted) {
        return;
      }
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    try {
      // ChatService のストリーミング実行。断片はそのまま SSE として流す
      // クライアント切断時は abort signal を渡し、LLM 生成を中断する
      const result = await chatService.chatStream(data, send, abortController.signal);

      // 完了イベント（会話ID・モデル）を送信する
      // ※統計イベントはプロバイダから届いた順に既に送信済み
      send({
        type: StreamEventType.Done,
        conversationId: result.conversationId,
        response: result.response,
      });
    } catch (error) {
      // クライアント切断による中断はクライアントが既にいなくなったため
      // エラーイベントを送らない（書き込み先がない）
      if (abortController.signal.aborted) {
        return;
      }
      // それ以外のエラーイベントを送信してストリームを閉じる
      send({
        type: StreamEventType.Error,
        error:
          error instanceof Error
            ? error.message
            : 'Failed to get response from LLM',
      });
    }

    res.end();
  }
}
