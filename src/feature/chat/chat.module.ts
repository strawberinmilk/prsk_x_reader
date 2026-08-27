import { Module } from '@nestjs/common';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { CharacterModule } from 'src/lore/character/character.module';
import { ContextModule } from 'src/lore/context/context.module';
import { LlmModule } from 'src/core/llm/llm.module';
import { PromptModule } from 'src/core/prompt/prompt.module';
import { ConversationModule } from 'src/core/conversation/conversation.module';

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
