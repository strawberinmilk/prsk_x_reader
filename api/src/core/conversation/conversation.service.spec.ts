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
  });
});
