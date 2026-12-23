import { APP_GUARD } from '@nestjs/core';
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
import { ApiKeyGuard } from 'src/core/auth/api-key.guard';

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
  providers: [
    AppService,
    // APIキー認証をグローバルに適用する（issue #27）。
    // API_KEY 環境変数が未設定なら guard は常に許可し、現行挙動を維持する。
    {
      provide: APP_GUARD,
      useClass: ApiKeyGuard,
    },
  ],
})
export class AppModule {}
