import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { LlmModule } from './llm/llm.module';
import { ChatController } from './chat/chat.controller';
import { ChatModule } from './chat/chat.module';
import { CharacterModule } from './character/character.module';
import { ContextModule } from './context/context.module';
import { PromptModule } from './prompt/prompt.module';
import { ConversationModule } from './conversation/conversation.module';
import { StoryModule } from './story/story.module';

@Module({
  imports: [LlmModule, ChatModule, CharacterModule, ContextModule, PromptModule, ConversationModule, StoryModule],
  controllers: [AppController, ChatController],
  providers: [AppService],
})
export class AppModule {}
