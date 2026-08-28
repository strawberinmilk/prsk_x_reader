import { Module } from '@nestjs/common';
import { PromptService } from './prompt.service';
import { ContextModule } from 'src/lore/context/context.module';

@Module({
  imports: [ContextModule],
  providers: [PromptService],
  exports: [PromptService],
})
export class PromptModule {}
