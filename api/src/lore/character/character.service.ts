import { Injectable, NotFoundException } from '@nestjs/common';
import { Character } from './types/character';
import { CoreSqliteService } from 'src/core/sqlite/sqlite.service';
import { mkdirSync, readFileSync, existsSync } from 'fs';
import { join, resolve } from 'path';

/**
 * キャラクター情報の永続化サービス
 * SQLite（lore.db）の characters テーブルを操作する
 * 初回起動時は docs/ の Lore ファイルを seed として投入する
 */
@Injectable()
export class CharacterService {
  private readonly docsDir = join(__dirname, 'docs');

  constructor(private readonly sqliteService: CoreSqliteService) {
    // テーブル作成
    this.sqliteService.exec(`
      CREATE TABLE IF NOT EXISTS characters (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        prompt TEXT NOT NULL,
        context_ids TEXT NOT NULL
      );
    `);

    // 初回起動時のみ docs/ の Lore ファイルを seed として投入する
    const count = this.sqliteService
      .prepare('SELECT COUNT(*) AS cnt FROM characters')
      .get() as { cnt?: number } | undefined;

    if (!count || count.cnt === 0) {
      this.seedFromDocs();
    }
  }

  /**
   * 全キャラクターを取得する
   * @returns キャラクターのリスト
   */
  findAll(): Character[] {
    const rows = this.sqliteService
      .prepare('SELECT id, name, prompt, context_ids FROM characters')
      .all() as { id: string; name: string; prompt: string; context_ids: string }[];

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      prompt: row.prompt,
      contextIds: this.parseContextIds(row.context_ids),
    }));
  }

  /**
   * IDに基づいてキャラクターを取得する
   * @param id キャラクターID
   * @returns キャラクター
   */
  findById(id: string): Character {
    const row = this.sqliteService
      .prepare('SELECT id, name, prompt, context_ids FROM characters WHERE id = ?')
      .get(id) as { id: string; name: string; prompt: string; context_ids: string } | undefined;

    if (!row) {
      throw new NotFoundException(`Character not found: ${id}`);
    }

    return {
      id: row.id,
      name: row.name,
      prompt: row.prompt,
      contextIds: this.parseContextIds(row.context_ids),
    };
  }

  /**
   * キャラクターを新規作成する
   * @param character 作成するキャラクター
   * @returns 作成されたキャラクター
   */
  create(character: Character): Character {
    this.sqliteService
      .prepare(
        'INSERT INTO characters (id, name, prompt, context_ids) VALUES (?, ?, ?, ?)',
      )
      .run(
        character.id,
        character.name,
        character.prompt,
        JSON.stringify(character.contextIds),
      );

    return character;
  }

  /**
   * キャラクターを更新する
   * @param id 更新対象のキャラクターID
   * @param character 更新する内容（id は無視される）
   * @returns 更新されたキャラクター
   */
  update(id: string, character: Omit<Character, 'id'>): Character {
    this.findById(id);

    this.sqliteService
      .prepare('UPDATE characters SET name = ?, prompt = ?, context_ids = ? WHERE id = ?')
      .run(character.name, character.prompt, JSON.stringify(character.contextIds), id);

    return { id, ...character };
  }

  /**
   * キャラクターを削除する
   * @param id 削除対象のキャラクターID
   */
  remove(id: string): void {
    this.findById(id);

    this.sqliteService.prepare('DELETE FROM characters WHERE id = ?').run(id);
  }

  /**
   * context_ids を配列にパースする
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
  private seedFromDocs(): void {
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

    for (const [id, fileName] of Object.entries(docsMap)) {
      const filePath = join(this.docsDir, fileName);

      // Loreファイルが存在しない場合はスキップ
      if (!existsSync(filePath)) {
        continue;
      }

      const prompt = readFileSync(filePath, 'utf-8');

      this.create({
        id,
        name: nameMap[id] ?? id,
        prompt,
        contextIds: contextIdsMap[id] ?? [],
      });
    }
  }
}