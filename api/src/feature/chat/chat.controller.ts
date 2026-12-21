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
    // クライアントへ SSE として応答ストリームを書き出すための準備
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    // リバースプロキシのバッファリングを無効化
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    const { chatService } = this;

    const send = (event: object) => {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    try {
      // ChatService のストリーミング実行。断片はそのまま SSE として流す
      const result = await chatService.chatStream(data, send);

      // 完了イベント（会話ID・モデル）を送信する
      // ※統計イベントはプロバイダから届いた順に既に送信済み
      send({
        type: StreamEventType.Done,
        conversationId: result.conversationId,
        response: result.response,
      });
    } catch (error) {
      // エラーイベントを送信してストリームを閉じる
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
