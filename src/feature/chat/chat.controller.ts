import { Body, Controller, Param, Post } from '@nestjs/common';
import { ChatService } from './chat.service';
import { ConversationService } from 'src/core/conversation/conversation.service';

@Controller('chat')
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly conversationService: ConversationService,
  ) {}

  @Post(':characterId')
  createConversation(@Param('characterId') characterId: string) {
    return this.conversationService.create(characterId);
  }

  @Post(':conversationId/message')
  async chat(
    @Param('conversationId') conversationId: string,
    @Body('message') message: string,
  ) {
    return this.chatService.chat(conversationId, message);
  }
}
