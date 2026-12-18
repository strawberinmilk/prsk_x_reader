import { Module } from '@nestjs/common';
import { CoreSqliteService } from './sqlite.service';

@Module({
  providers: [CoreSqliteService],
  exports: [CoreSqliteService],
})
export class SqliteModule {}