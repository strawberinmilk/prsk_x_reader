import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ConversationService } from 'src/core/conversation/conversation.service';

@Controller('conversations')
export class ConversationController {
  constructor(private readonly conversationService: ConversationService) {}

  /**
   * 会話一覧を取得する
   * @returns 会話のリスト（作成新しい順）
   */
  @Get()
  findAll() {
    return this.conversationService.findAll();
  }

  /**
   * 特定の会話を取得する
   * @param id 会話ID
   * @returns 会話（メッセージ履歴含む）
   */
  @Get(':id')
  findById(@Param('id') id: string) {
    return this.conversationService.findById(id);
  }
}