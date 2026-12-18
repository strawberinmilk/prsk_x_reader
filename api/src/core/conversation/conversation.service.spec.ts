import { Test, TestingModule } from '@nestjs/testing';
import { ConversationService } from './conversation.service';
import { SqliteService } from './sqlite.service';
import { ChatRole } from 'src/core/llm/types/chat-message';

describe('ConversationService', () => {
  let service: ConversationService;
  let sqliteService: SqliteService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [SqliteService, ConversationService],
    }).compile();

    service = module.get<ConversationService>(ConversationService);
    sqliteService = module.get<SqliteService>(SqliteService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a conversation and persist it', () => {
      const conversation = service.create('mizuki');

      expect(conversation.id).toBeDefined();
      expect(conversation.characterId).toBe('mizuki');
      expect(conversation.messages).toEqual([]);

      // DBに保存されていることを確認する
      const found = service.findById(conversation.id);
      expect(found).toEqual(conversation);
    });
  });

  describe('findById', () => {
    it('should throw when conversation does not exist', () => {
      expect(() => service.findById('nonexistent-id')).toThrow();
    });
  });

  describe('addMessage', () => {
    it('should append messages in order', () => {
      const conversation = service.create('mizuki');

      service.addMessage(conversation.id, { role: ChatRole.User, content: 'おっはよ〜' });
      service.addMessage(conversation.id, { role: ChatRole.Assistant, content: 'おっはよー！' });

      const found = service.findById(conversation.id);
      expect(found.messages).toEqual([
        { role: ChatRole.User, content: 'おっはよ〜' },
        { role: ChatRole.Assistant, content: 'おっはよー！' },
      ]);
    });
  });
});