import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { LlmModule } from 'src/core/llm/llm.module';
import { ChatController } from 'src/feature/chat/chat.controller';
import { ConversationController } from 'src/core/conversation/conversation.controller';
import { CharacterController } from 'src/lore/character/character.controller';
import { ContextController } from 'src/lore/context/context.controller';
import { ChatModule } from 'src/feature/chat/chat.module';
import { CharacterModule } from 'src/lore/character/character.module';
import { ContextModule } from 'src/lore/context/context.module';
import { PromptModule } from 'src/core/prompt/prompt.module';
import { ConversationModule } from 'src/core/conversation/conversation.module';
import { StoryModule } from 'src/feature/story/story.module';

@Module({
  imports: [
    LlmModule,
    ChatModule,
    CharacterModule,
    ContextModule,
    PromptModule,
    ConversationModule,
    StoryModule,
  ],
  controllers: [
    AppController,
    ChatController,
    ConversationController,
    CharacterController,
    ContextController,
  ],
  providers: [AppService],
})
export class AppModule {}
