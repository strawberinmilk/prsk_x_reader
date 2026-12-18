import { Test, TestingModule } from '@nestjs/testing';
import { ContextService } from './context.service';
import { CoreSqliteService } from 'src/core/sqlite/sqlite.service';

describe('ContextService', () => {
  let service: ContextService;

  beforeEach(async () => {
    // テスト時はインメモリDBを使用する
    process.env.DATA_DIR = ':memory:';

    const module: TestingModule = await Test.createTestingModule({
      providers: [CoreSqliteService, ContextService],
    }).compile();

    service = module.get<ContextService>(ContextService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('seed', () => {
    it('should seed default contexts on first run', () => {
      const contexts = service.findAll();

      // 既定コンテキストが seed されていること
      expect(contexts.length).toBeGreaterThanOrEqual(4);

      const niigo = contexts.find((c) => c.id === 'niigo');
      expect(niigo).toBeDefined();
      expect(niigo.name).toBe('25時、ナイトコードで。');
    });
  });

  describe('findByIds', () => {
    it('should return only existing contexts', () => {
      const contexts = service.findByIds(['project-sekai', 'nonexistent']);

      expect(contexts.length).toBe(1);
      expect(contexts[0].id).toBe('project-sekai');
    });
  });

  describe('CRUD', () => {
    it('should create, update and remove a context', () => {
      const created = service.create({
        id: 'test-context',
        name: 'テストコンテキスト',
        content: 'テスト内容',
      });

      const found = service.findById('test-context');
      expect(found).toEqual(created);

      const updated = service.update('test-context', {
        name: 'テストコンテキスト2',
        content: 'テスト内容2',
      });
      expect(updated.name).toBe('テストコンテキスト2');
      expect(updated.content).toBe('テスト内容2');

      service.remove('test-context');
      expect(service.findById('test-context')).toBeNull();
    });
  });
});