import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CharacterService } from './character.service';
import { CharacterEntity } from './entities/character.entity';

describe('CharacterService', () => {
  let service: CharacterService;

  beforeEach(async () => {
    // テスト時はインメモリDBを使用する
    process.env.DATA_DIR = ':memory:';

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

    // 非同期の seed 処理を待つ
    await new Promise((resolve) => setTimeout(resolve, 100));
  });

  afterEach(async () => {
    // DB接続をクローズしてテスト間の干渉を防ぐ
    await service['characterRepository'].manager.connection.destroy();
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
