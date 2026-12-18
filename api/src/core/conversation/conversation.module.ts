import { Module } from '@nestjs/common';
import { ConversationService } from './conversation.service';
import { SqliteService } from './sqlite.service';

@Module({
  providers: [SqliteService, ConversationService],
  exports: [ConversationService],
})
export class ConversationModule {}
