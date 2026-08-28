import { Body, Controller, Post } from '@nestjs/common';
import { ChatService } from './chat.service';
import { ConversationService } from 'src/core/conversation/conversation.service';
import { ChatRequestDto } from './types/chat.dto';

@Controller('chat')
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly conversationService: ConversationService,
  ) {}

  // @Post(':characterId')
  // createConversation(@Param('characterId') characterId: string) {
  //   return this.conversationService.create(characterId);
  // }

  /**
   * 一対一チャット
   * @param data ChatRequestDto
   * @returns
   */
  @Post('message')
  async chat(@Body() data: ChatRequestDto) {
    return this.chatService.chat(data);
  }
}
