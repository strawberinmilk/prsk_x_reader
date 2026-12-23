import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Character } from './types/character';
import { CharacterEntity } from './entities/character.entity';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

/**
 * キャラクター情報の永続化サービス
 * TypeORM の CharacterRepository を経由して characters テーブルを操作する
 * 初回起動時は docs/ の Lore ファイルを seed として投入する
 */
@Injectable()
export class CharacterService implements OnModuleInit {
  // docsDir は環境変数で差し替え可能（テストでは一時ディレクトリを指す）
  private readonly docsDir = process.env.CHARACTER_DOCS_DIR ?? join(__dirname, 'docs');

  constructor(
    @InjectRepository(CharacterEntity)
    private readonly characterRepository: Repository<CharacterEntity>,
  ) {}

  /**
   * モジュール初期化時に docs/ の Lore ファイルを seed する
   * 初回起動時のみ投入し、完了を await してから初期化を終える
   */
  async onModuleInit(): Promise<void> {
    const count = await this.characterRepository.count();
    if (count === 0) {
      await this.seedFromDocs();
    }
  }

  /**
   * 全キャラクターを取得する
   * @returns キャラクターのリスト
   */
  async findAll(): Promise<Character[]> {
    const entities = await this.characterRepository.find();
    return entities.map((entity) => this.toDomain(entity));
  }

  /**
   * IDに基づいてキャラクターを取得する
   * @param id キャラクターID
   * @returns キャラクター
   */
  async findById(id: string): Promise<Character> {
    const entity = await this.characterRepository.findOne({ where: { id } });

    if (!entity) {
      throw new NotFoundException(`Character not found: ${id}`);
    }

    return this.toDomain(entity);
  }

  /**
   * キャラクターを新規作成する
   * @param character 作成するキャラクター
   * @returns 作成されたキャラクター
   */
  async create(character: Character): Promise<Character> {
    await this.characterRepository.save({
      id: character.id,
      name: character.name,
      prompt: character.prompt,
      contextIds: JSON.stringify(character.contextIds),
    });

    return character;
  }

  /**
   * キャラクターを更新する
   * @param id 更新対象のキャラクターID
   * @param character 更新する内容（id は無視される）
   * @returns 更新されたキャラクター
   */
  async update(
    id: string,
    character: Omit<Character, 'id'>,
  ): Promise<Character> {
    const entity = await this.characterRepository.findOne({ where: { id } });

    if (!entity) {
      throw new NotFoundException(`Character not found: ${id}`);
    }

    entity.name = character.name;
    entity.prompt = character.prompt;
    entity.contextIds = JSON.stringify(character.contextIds);

    await this.characterRepository.save(entity);

    return { id, ...character };
  }

  /**
   * キャラクターを削除する
   * @param id 削除対象のキャラクターID
   */
  async remove(id: string): Promise<void> {
    const entity = await this.characterRepository.findOne({ where: { id } });

    if (!entity) {
      throw new NotFoundException(`Character not found: ${id}`);
    }

    await this.characterRepository.delete(id);
  }

  /**
   * エンティティをドメイン型に変換する
   * @param entity 変換元エンティティ
   * @returns ドメイン型のキャラクター
   */
  private toDomain(entity: CharacterEntity): Character {
    return {
      id: entity.id,
      name: entity.name,
      prompt: entity.prompt,
      contextIds: this.parseContextIds(entity.contextIds),
    };
  }

  /**
   * contextIds を配列にパースする
   * @param raw DBに保存されたJSON文字列
   * @returns パースされた配列
   */
  private parseContextIds(raw: string): string[] {
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  }

  /**
   * docs/ 内の Lore ファイルを seed として DB に投入する
   */
  private async seedFromDocs(): Promise<void> {
    // キャラクターID → Loreファイル名の対応
    const docsMap: Record<string, string> = {
      'kanade-yoisaki': 'kanade.md',
      'mafuyu-asahina': 'mafuyu.md',
      'mizuki-akiyama': 'mizuki.md',
      'ena-shinonome': 'ena.md',
    };

    // contextIds の既定値
    const contextIdsMap: Record<string, string[]> = {
      'kanade-yoisaki': ['project-sekai', 'niigo'],
      'mafuyu-asahina': ['project-sekai', 'miyamasuzaka-high-school', 'niigo'],
      'mizuki-akiyama': ['project-sekai', 'kamiyama-high-school', 'niigo'],
      'ena-shinonome': ['project-sekai', 'kamiyama-high-school', 'niigo'],
    };

    // 表示名の既定値
    const nameMap: Record<string, string> = {
      'kanade-yoisaki': '宵崎奏',
      'mafuyu-asahina': '朝比奈まふゆ',
      'mizuki-akiyama': '暁山瑞希',
      'ena-shinonome': '東雲絵名',
    };

    const seeds: Character[] = [];

    for (const [id, fileName] of Object.entries(docsMap)) {
      const filePath = join(this.docsDir, fileName);

      // Loreファイルが存在しない場合はスキップ
      if (!existsSync(filePath)) {
        continue;
      }

      const prompt = readFileSync(filePath, 'utf-8');

      seeds.push({
        id,
        name: nameMap[id] ?? id,
        prompt,
        contextIds: contextIdsMap[id] ?? [],
      });
    }

    if (seeds.length > 0) {
      await this.characterRepository.save(
        seeds.map((character) => ({
          id: character.id,
          name: character.name,
          prompt: character.prompt,
          contextIds: JSON.stringify(character.contextIds),
        })),
      );
    }
  }
}
