import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { CharacterService } from './character.service';
import { CharacterCreateDto, CharacterUpdateDto } from './types/character.dto';

@Controller('characters')
export class CharacterController {
  constructor(private readonly characterService: CharacterService) {}

  /**
   * 全キャラクターを取得する
   * @returns キャラクターのリスト
   */
  @Get()
  findAll() {
    return this.characterService.findAll();
  }

  /**
   * 特定のキャラクターを取得する
   * @param id キャラクターID
   * @returns キャラクター
   */
  @Get(':id')
  findById(@Param('id') id: string) {
    return this.characterService.findById(id);
  }

  /**
   * キャラクターを新規作成する
   * @param character 作成するキャラクター（DTOで入力検証）
   * @returns 作成されたキャラクター
   */
  @Post()
  create(@Body() character: CharacterCreateDto) {
    return this.characterService.create(character);
  }

  /**
   * キャラクターを更新する
   * @param id 更新対象のキャラクターID
   * @param character 更新する内容（DTOで入力検証。id はパスパラメータで指定）
   * @returns 更新されたキャラクター
   */
  @Put(':id')
  update(@Param('id') id: string, @Body() character: CharacterUpdateDto) {
    return this.characterService.update(id, character);
  }

  /**
   * キャラクターを削除する
   * @param id 削除対象のキャラクターID
   */
  @Delete(':id')
  async remove(@Param('id') id: string) {
    await this.characterService.remove(id);
    return { deleted: true };
  }
}
