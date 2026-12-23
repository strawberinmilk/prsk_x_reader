import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContextService } from './context.service';
import { ContextEntity } from './entities/context.entity';

describe('ContextService', () => {
  let service: ContextService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'better-sqlite3',
          database: ':memory:',
          entities: [ContextEntity],
          synchronize: true,
          dropSchema: true, // 各テストで毎回クリーンなDBにする
        }),
        TypeOrmModule.forFeature([ContextEntity]),
      ],
      providers: [ContextService],
    }).compile();

    service = module.get<ContextService>(ContextService);

    // onModuleInit で seed を完了させてから初期化を終える
    await module.init();
  });

  afterEach(async () => {
    // DB接続をクローズしてテスト間の干渉を防ぐ
    await service['contextRepository'].manager.connection.destroy();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('seed', () => {
    it('should seed default contexts on first run', async () => {
      const contexts = await service.findAll();

      // 既定コンテキストが seed されていること
      expect(contexts.length).toBeGreaterThanOrEqual(4);

      const niigo = contexts.find((c) => c.id === 'niigo');
      expect(niigo).toBeDefined();
      expect(niigo!.name).toBe('25時、ナイトコードで。');
    });
  });

  describe('findByIds', () => {
    it('should return only existing contexts', async () => {
      const contexts = await service.findByIds([
        'project-sekai',
        'nonexistent',
      ]);

      expect(contexts.length).toBe(1);
      expect(contexts[0].id).toBe('project-sekai');
    });

    it('should return contexts in the order of the given ids', async () => {
      const contexts = await service.findByIds([
        'miyamasuzaka-high-school',
        'project-sekai',
        'niigo',
        'kamiyama-high-school',
      ]);

      expect(contexts.map((c) => c.id)).toEqual([
        'miyamasuzaka-high-school',
        'project-sekai',
        'niigo',
        'kamiyama-high-school',
      ]);
    });

    it('should keep order even when nonexistent ids are mixed in', async () => {
      const contexts = await service.findByIds([
        'nonexistent-1',
        'niigo',
        'nonexistent-2',
        'project-sekai',
      ]);

      // 存在しないIDはスキップされ、残りは指定順のまま
      expect(contexts.map((c) => c.id)).toEqual(['niigo', 'project-sekai']);
    });
  });

  describe('CRUD', () => {
    it('should create, update and remove a context', async () => {
      const created = await service.create({
        id: 'test-context',
        name: 'テストコンテキスト',
        content: 'テスト内容',
      });

      const found = await service.findById('test-context');
      expect(found).toEqual(created);

      const updated = await service.update('test-context', {
        name: 'テストコンテキスト2',
        content: 'テスト内容2',
      });
      expect(updated!.name).toBe('テストコンテキスト2');
      expect(updated!.content).toBe('テスト内容2');

      await service.remove('test-context');
      expect(await service.findById('test-context')).toBeNull();
    });
  });
});
