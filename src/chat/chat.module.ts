import { Module } from '@nestjs/common';
import { ChatController } from './chat.controller';
import { LlmModule } from '../llm/llm.module';
import { ChatService } from './chat.service';
import { CharacterModule } from '../character/character.module';
import { ContextModule } from '../context/context.module';
import { PromptModule } from '../prompt/prompt.module';
import { ConversationModule } from '../conversation/conversation.module';

@Module({
  imports: [
    LlmModule,
    CharacterModule,
    ContextModule,
    PromptModule,
    ConversationModule,
  ],
  controllers: [ChatController],
  providers: [ChatService],
  exports: [ChatService],
})
export class ChatModule {}
