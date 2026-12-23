import { Test, TestingModule } from '@nestjs/testing';
import { ChatService } from './chat.service';
import { LlmService } from 'src/core/llm/llm.service';
import { CharacterService } from 'src/lore/character/character.service';
import { PromptService } from 'src/core/prompt/prompt.service';
import { ConversationService } from 'src/core/conversation/conversation.service';
import { ChatRole, ChatMessage } from 'src/core/llm/types/chat-message';
import { Conversation } from 'src/core/conversation/types/conversation';
import { ChatRequestDto } from './types/chat.dto';

describe('ChatService', () => {
  let service: ChatService;
  let llmChatStream: jest.Mock;
  let characterFindById: jest.Mock;
  let buildCharacterPrompt: jest.Mock;
  let conversationFindById: jest.Mock;
  let conversationCreate: jest.Mock;
  let addMessage: jest.Mock;

  const character = { id: 'char-1' };
  const systemMessages: ChatMessage[] = [
    { role: ChatRole.System, content: 'システムプロンプト' },
  ];

  beforeEach(async () => {
    llmChatStream = jest.fn().mockResolvedValue({
      content: 'llm応答',
      model: 'test-model',
    });
    characterFindById = jest.fn().mockResolvedValue(character);
    buildCharacterPrompt = jest.fn().mockResolvedValue(systemMessages);
    conversationFindById = jest.fn();
    conversationCreate = jest.fn();
    addMessage = jest.fn().mockResolvedValue(undefined);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChatService,
        {
          provide: LlmService,
          useValue: { chatStream: llmChatStream },
        },
        {
          provide: CharacterService,
          useValue: { findById: characterFindById },
        },
        {
          provide: PromptService,
          useValue: { buildCharacterPrompt },
        },
        {
          provide: ConversationService,
          useValue: {
            findById: conversationFindById,
            create: conversationCreate,
            addMessage,
          },
        },
      ],
    }).compile();

    service = module.get<ChatService>(ChatService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('chatStream', () => {
    /**
     * LlmService に渡された messages を取り出すヘルパー
     * chatStream が呼ばれていなければ失敗する
     */
    function getSentMessages(): ChatMessage[] {
      expect(llmChatStream).toHaveBeenCalledTimes(1);
      const [messages] = llmChatStream.mock.calls[0];
      return messages as ChatMessage[];
    }

    it('既存会話の continuing case では、LLMへ渡ったmessagesの末尾が今回のuserMessageである', async () => {
      // 履歴を持つ既存会話を返すモックを準備する
      const history: ChatMessage[] = [
        { role: ChatRole.User, content: '過去の質問' },
        { role: ChatRole.Assistant, content: '過去の回答' },
      ];
      const conversation: Conversation = {
        id: 'conv-1',
        characterId: 'char-1',
        messages: history,
      };
      conversationFindById.mockResolvedValue(conversation);

      const request = new ChatRequestDto();
      request.message = '今回の質問';
      request.conversationId = 'conv-1';

      await service.chatStream(request, () => {});

      const sentMessages = getSentMessages();

      // 末尾が今回の userMessage であること（1ターンずれの回帰防止）
      expect(sentMessages[sentMessages.length - 1]).toEqual({
        role: ChatRole.User,
        content: '今回の質問',
      });
      // 履歴とシステムメッセージも渡っていること
      expect(sentMessages.slice(0, -1)).toEqual([
        ...systemMessages,
        ...history,
      ]);
    });

    it('新規会話（履歴ゼロ）でもLLMへ今回のuserMessageが含まれる', async () => {
      // 履歴ゼロの新規会話を返すモックを準備する
      const conversation: Conversation = {
        id: 'conv-new',
        characterId: 'char-1',
        messages: [],
      };
      conversationCreate.mockResolvedValue(conversation);

      const request = new ChatRequestDto();
      request.message = 'こんにちは';
      request.characterId = 'char-1';

      await service.chatStream(request, () => {});

      const sentMessages = getSentMessages();

      // 新規会話でも末尾が今回の userMessage であること
      expect(sentMessages[sentMessages.length - 1]).toEqual({
        role: ChatRole.User,
        content: 'こんにちは',
      });
      expect(sentMessages).toContainEqual({
        role: ChatRole.User,
        content: 'こんにちは',
      });
    });
  });
});
