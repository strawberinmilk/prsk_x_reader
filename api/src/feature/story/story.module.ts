import { Module } from '@nestjs/common';
import { StoryService } from 'src/feature/story/story.service';
import { StoryController } from 'src/feature/story/story.controller';
import { CharacterModule } from 'src/lore/character/character.module';
import { ContextModule } from 'src/lore/context/context.module';
import { PromptModule } from 'src/core/prompt/prompt.module';
import { LlmModule } from 'src/core/llm/llm.module';

@Module({
  imports: [CharacterModule, ContextModule, PromptModule, LlmModule],
  providers: [StoryService],
  controllers: [StoryController],
  exports: [StoryService],
})
export class StoryModule {}
