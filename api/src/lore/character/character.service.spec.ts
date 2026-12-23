import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { CharacterService } from './character.service';
import { CharacterEntity } from './entities/character.entity';

describe('CharacterService', () => {
  let service: CharacterService;
  let docsDir: string;

  beforeEach(async () => {
    // テスト時はインメモリDBを使用する
    process.env.DATA_DIR = ':memory:';

    // 実 lore ファイルに依存しないよう、一時ディレクトリにダミーの .md を用意する
    docsDir = mkdtempSync(join(tmpdir(), 'character-seed-'));
    const dummyDocs: Record<string, string> = {
      'kanade.md': 'dummy kanade lore',
      'mafuyu.md': 'dummy mafuyu lore',
      'mizuki.md': 'dummy 暁山瑞希 lore',
      'ena.md': 'dummy ena lore',
    };
    for (const [fileName, content] of Object.entries(dummyDocs)) {
      writeFileSync(join(docsDir, fileName), content);
    }
    process.env.CHARACTER_DOCS_DIR = docsDir;

    const module: TestingModule = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'better-sqlite3',
          database: ':memory:',
          entities: [CharacterEntity],
          synchronize: true,
          dropSchema: true, // 各テストで毎回クリーンなDBにする
        }),
        TypeOrmModule.forFeature([CharacterEntity]),
      ],
      providers: [CharacterService],
    }).compile();

    service = module.get<CharacterService>(CharacterService);

    // seed 処理の完了を待つ（固定 sleep ではない）
    await service['seedPromise'];
  });

  afterEach(async () => {
    // DB接続をクローズしてテスト間の干渉を防ぐ
    await service['characterRepository'].manager.connection.destroy();
    // 一時ディレクトリをクリーンアップする
    rmSync(docsDir, { recursive: true, force: true });
    delete process.env.CHARACTER_DOCS_DIR;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('seed', () => {
    it('should seed default characters from docs on first run', async () => {
      const characters = await service.findAll();

      // 既定キャラが seed されていること
      expect(characters.length).toBeGreaterThanOrEqual(4);

      const mizuki = characters.find((c) => c.id === 'mizuki-akiyama');
      expect(mizuki).toBeDefined();
      expect(mizuki!.name).toBe('暁山瑞希');
      expect(mizuki!.prompt).toContain('暁山瑞希');
    });
  });

  describe('findById', () => {
    it('should throw when character does not exist', async () => {
      await expect(service.findById('nonexistent')).rejects.toThrow();
    });
  });

  describe('CRUD', () => {
    it('should create, update and remove a character', async () => {
      const created = await service.create({
        id: 'test-character',
        name: 'テストキャラ',
        prompt: 'テストプロンプト',
        contextIds: ['project-sekai'],
      });

      const found = await service.findById('test-character');
      expect(found.id).toBe(created.id);
      expect(found.name).toBe(created.name);
      expect(found.prompt).toBe(created.prompt);
      expect(found.contextIds).toEqual(created.contextIds);

      const updated = await service.update('test-character', {
        name: 'テストキャラ2',
        prompt: 'テストプロンプト2',
        contextIds: [],
      });
      expect(updated.name).toBe('テストキャラ2');
      expect(updated.prompt).toBe('テストプロンプト2');

      await service.remove('test-character');
      await expect(service.findById('test-character')).rejects.toThrow();
    });
  });
});
