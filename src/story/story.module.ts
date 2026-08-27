import { Module } from '@nestjs/common';
import { StoryService } from './story.service';
import { StoryController } from './story.controller';
import { CharacterModule } from '../character/character.module';
import { ContextModule } from '../context/context.module';
import { PromptModule } from '../prompt/prompt.module';
import { LlmModule } from '../llm/llm.module';

@Module({
  imports: [CharacterModule, ContextModule, PromptModule, LlmModule],
  providers: [StoryService],
  controllers: [StoryController],
  exports: [StoryService],
})
export class StoryModule {}
