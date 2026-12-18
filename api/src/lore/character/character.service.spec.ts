import { Test, TestingModule } from '@nestjs/testing';
import { CharacterService } from './character.service';
import { CoreSqliteService } from 'src/core/sqlite/sqlite.service';

describe('CharacterService', () => {
  let service: CharacterService;

  beforeEach(async () => {
    // テスト時はインメモリDBを使用する
    process.env.DATA_DIR = ':memory:';

    const module: TestingModule = await Test.createTestingModule({
      providers: [CoreSqliteService, CharacterService],
    }).compile();

    service = module.get<CharacterService>(CharacterService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('seed', () => {
    it('should seed default characters from docs on first run', () => {
      const characters = service.findAll();

      // 既定キャラが seed されていること
      expect(characters.length).toBeGreaterThanOrEqual(4);

      const mizuki = characters.find((c) => c.id === 'mizuki-akiyama');
      expect(mizuki).toBeDefined();
      expect(mizuki.name).toBe('暁山瑞希');
      expect(mizuki.prompt).toContain('暁山瑞希');
    });
  });

  describe('findById', () => {
    it('should throw when character does not exist', () => {
      expect(() => service.findById('nonexistent')).toThrow();
    });
  });

  describe('CRUD', () => {
    it('should create, update and remove a character', () => {
      const created = service.create({
        id: 'test-character',
        name: 'テストキャラ',
        prompt: 'テストプロンプト',
        contextIds: ['project-sekai'],
      });

      const found = service.findById('test-character');
      expect(found).toEqual(created);

      const updated = service.update('test-character', {
        name: 'テストキャラ2',
        prompt: 'テストプロンプト2',
        contextIds: [],
      });
      expect(updated.name).toBe('テストキャラ2');
      expect(updated.prompt).toBe('テストプロンプト2');

      service.remove('test-character');
      expect(() => service.findById('test-character')).toThrow();
    });
  });
});