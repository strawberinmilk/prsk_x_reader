import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { ContextService } from './context.service';
import { Context } from './types/context';

@Controller('contexts')
export class ContextController {
  constructor(private readonly contextService: ContextService) {}

  /**
   * 全コンテキストを取得する
   * @returns コンテキストのリスト
   */
  @Get()
  findAll() {
    return this.contextService.findAll();
  }

  /**
   * 特定のコンテキストを取得する
   * @param id コンテキストID
   * @returns コンテキスト
   */
  @Get(':id')
  async findById(@Param('id') id: string) {
    const context = await this.contextService.findById(id);
    if (!context) {
      throw new NotFoundException(`Context not found: ${id}`);
    }
    return context;
  }

  /**
   * コンテキストを新規作成する
   * @param context 作成するコンテキスト
   * @returns 作成されたコンテキスト
   */
  @Post()
  create(@Body() context: Context) {
    return this.contextService.create(context);
  }

  /**
   * コンテキストを更新する
   * @param id 更新対象のコンテキストID
   * @param context 更新する内容（id は無視される）
   * @returns 更新されたコンテキスト
   */
  @Put(':id')
  update(@Param('id') id: string, @Body() context: Omit<Context, 'id'>) {
    return this.contextService.update(id, context);
  }

  /**
   * コンテキストを削除する
   * @param id 削除対象のコンテキストID
   */
  @Delete(':id')
  async remove(@Param('id') id: string) {
    await this.contextService.remove(id);
    return { deleted: true };
  }
}
