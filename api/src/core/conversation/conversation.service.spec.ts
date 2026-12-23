import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConversationService } from './conversation.service';
import { ConversationEntity } from './entities/conversation.entity';
import { MessageEntity } from './entities/message.entity';
import { ChatRole } from 'src/core/llm/types/chat-message';

describe('ConversationService', () => {
  let service: ConversationService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'better-sqlite3',
          database: ':memory:',
          entities: [ConversationEntity, MessageEntity],
          synchronize: true,
          dropSchema: true, // 各テストで毎回クリーンなDBにする
        }),
        TypeOrmModule.forFeature([ConversationEntity, MessageEntity]),
      ],
      providers: [ConversationService],
    }).compile();

    service = module.get<ConversationService>(ConversationService);
  });

  afterEach(async () => {
    // DB接続をクローズしてテスト間の干渉を防ぐ
    await service['conversationRepository'].manager.connection.destroy();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a conversation and persist it', async () => {
      const conversation = await service.create('mizuki');

      expect(conversation.id).toBeDefined();
      expect(conversation.characterId).toBe('mizuki');
      expect(conversation.messages).toEqual([]);

      // DBに保存されていることを確認する
      const found = await service.findById(conversation.id);
      expect(found.id).toBe(conversation.id);
      expect(found.characterId).toBe(conversation.characterId);
    });
  });

  describe('findById', () => {
    it('should throw when conversation does not exist', async () => {
      await expect(service.findById('nonexistent-id')).rejects.toThrow();
    });

    it('should return conversation with message history ordered by seq', async () => {
      const conversation = await service.create('mizuki');

      await service.addMessage(conversation.id, {
        role: ChatRole.User,
        content: '1件目',
      });
      await service.addMessage(conversation.id, {
        role: ChatRole.Assistant,
        content: '2件目',
      });

      const found = await service.findById(conversation.id);
      expect(found.id).toBe(conversation.id);
      expect(found.characterId).toBe('mizuki');
      expect(found.messages).toEqual([
        { role: ChatRole.User, content: '1件目' },
        { role: ChatRole.Assistant, content: '2件目' },
      ]);
    });
  });

  describe('findAll', () => {
    it('should return empty list when no conversations exist', async () => {
      expect(await service.findAll()).toEqual([]);
    });

    it('should return summaries with message counts ordered by createdAt DESC', async () => {
      const empty = await service.create('hina');
      const withMessages = await service.create('mizuki');

      await service.addMessage(withMessages.id, {
        role: ChatRole.User,
        content: '1件目',
      });
      await service.addMessage(withMessages.id, {
        role: ChatRole.Assistant,
        content: '2件目',
      });
      await service.addMessage(empty.id, {
        role: ChatRole.User,
        content: '1件目',
      });

      const summaries = await service.findAll();
      // createdAt はミリ秒単位で同一になり得るので、IDで振り分けて検証する
      expect(summaries).toHaveLength(2);
      const byId = new Map(summaries.map((s) => [s.id, s]));
      expect(byId.get(empty.id)).toMatchObject({
        characterId: 'hina',
        messageCount: 1,
      });
      expect(byId.get(withMessages.id)).toMatchObject({
        characterId: 'mizuki',
        messageCount: 2,
      });
      // 作成新しい順になっていること
      expect(summaries.map((s) => s.createdAt)).toEqual(
        [...summaries.map((s) => s.createdAt)].sort((a, b) => b - a),
      );
    });

    it('should count messages of each conversation with a single aggregate query', async () => {
      const ids: string[] = [];
      for (const characterId of ['a', 'b', 'c']) {
        const conversation = await service.create(characterId);
        ids.push(conversation.id);
      }

      await service.addMessage(ids[0], { role: ChatRole.User, content: 'x' });
      await service.addMessage(ids[1], { role: ChatRole.User, content: 'y' });
      await service.addMessage(ids[1], { role: ChatRole.Assistant, content: 'z' });

      // findAll 中に messageRepository.count（N+1）が呼ばれていないことを確認する
      const countSpy = jest.spyOn(service['messageRepository'], 'count');
      const summaries = await service.findAll();
      expect(countSpy).not.toHaveBeenCalled();
      countSpy.mockRestore();

      // createdAt は同一ミリ秒になり得るので、IDで振り分けて検証する
      const byId = new Map(summaries.map((s) => [s.id, s.messageCount]));
      expect(byId.get(ids[0])).toBe(1);
      expect(byId.get(ids[1])).toBe(2);
      expect(byId.get(ids[2])).toBe(0);
    });
  });

  describe('addMessage', () => {
    it('should append messages in order', async () => {
      const conversation = await service.create('mizuki');

      await service.addMessage(conversation.id, {
        role: ChatRole.User,
        content: 'おっはよ〜',
      });
      await service.addMessage(conversation.id, {
        role: ChatRole.Assistant,
        content: 'おっはよー！',
      });

      const found = await service.findById(conversation.id);
      expect(found.messages).toEqual([
        { role: ChatRole.User, content: 'おっはよ〜' },
        { role: ChatRole.Assistant, content: 'おっはよー！' },
      ]);
    });

    it('should throw when conversation does not exist', async () => {
      await expect(
        service.addMessage('nonexistent-id', {
          role: ChatRole.User,
          content: 'おっはよ〜',
        }),
      ).rejects.toThrow();
    });

    it('should not load the full message history for existence check', async () => {
      const conversation = await service.create('mizuki');

      // findById 流用（全履歴の取得）していないことを確認する
      const findByIdSpy = jest.spyOn(service, 'findById');
      await service.addMessage(conversation.id, {
        role: ChatRole.User,
        content: 'おっはよ〜',
      });
      expect(findByIdSpy).not.toHaveBeenCalled();
      findByIdSpy.mockRestore();
    });
  });
});
