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

  /**
   * モックを初期化した上で ChatService を生成するヘルパー
   * HISTORY_LIMIT は service 生成前に設定済みであること（環境変数を参照するため）
   */
  async function buildService(): Promise<void> {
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
  }

  beforeEach(async () => {
    await buildService();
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

    describe('会話履歴の上限（HISTORY_LIMIT）', () => {
      /**
       * 指定期数の履歴を持つ会話をモックし、service を再生成する（環境変数を反映させるため）
       */
      async function prepareConversationWithHistory(
        count: number,
        limit: number | undefined,
      ): Promise<Conversation> {
        const history: ChatMessage[] = Array.from({ length: count }, (_, i) => ({
          role: i % 2 === 0 ? ChatRole.User : ChatRole.Assistant,
          content: `履歴-${i}`,
        }));
        const conversation: Conversation = {
          id: 'conv-1',
          characterId: 'char-1',
          messages: history,
        };

        if (limit === undefined) {
          delete process.env.HISTORY_LIMIT;
        } else {
          process.env.HISTORY_LIMIT = String(limit);
        }
        // service 再生成でモックが初期化されるため、その後に履歴を設定する
        await buildService();
        conversationFindById.mockResolvedValue(conversation);

        return conversation;
      }

      afterEach(() => {
        delete process.env.HISTORY_LIMIT;
      });

      it('履歴が上限を超える場合、直近N件 plus systemMessageと今回のuserMessageのみLLMへ送られる', async () => {
        const limit = 3;
        const conversation = await prepareConversationWithHistory(5, limit);

        const request = new ChatRequestDto();
        request.message = '今回の質問';
        request.conversationId = 'conv-1';

        await service.chatStream(request, () => {});

        const sentMessages = getSentMessages();

        // 送信内容: systemMessage + 直近3件 + 今回のuserMessage
        expect(sentMessages).toEqual([
          ...systemMessages,
          ...conversation.messages.slice(-limit),
          { role: ChatRole.User, content: '今回の質問' },
        ]);

        // DB上の履歴自体は削除されていない（読み込まれた会話履歴は変化しない）
        expect(conversation.messages).toHaveLength(5);
        // 会話履歴への書き込みはユーザーメッセージとLLM応答のみ
        expect(addMessage).toHaveBeenCalledTimes(2);
        expect(addMessage).toHaveBeenNthCalledWith(1, 'conv-1', {
          role: ChatRole.User,
          content: '今回の質問',
        });
      });

      it('履歴が上限以内の場合、systemMessageと合わせて全履歴がLLMへ送られる', async () => {
        const limit = 10;
        const conversation = await prepareConversationWithHistory(2, limit);

        const request = new ChatRequestDto();
        request.message = '今回の質問';
        request.conversationId = 'conv-1';

        await service.chatStream(request, () => {});

        const sentMessages = getSentMessages();

        expect(sentMessages).toEqual([
          ...systemMessages,
          ...conversation.messages,
          { role: ChatRole.User, content: '今回の質問' },
        ]);
      });

      it('HISTORY_LIMIT未設定時は既定値（直近20件）で切り捨てられる', async () => {
        const conversation = await prepareConversationWithHistory(25, undefined);

        const request = new ChatRequestDto();
        request.message = '今回の質問';
        request.conversationId = 'conv-1';

        await service.chatStream(request, () => {});

        const sentMessages = getSentMessages();

        expect(sentMessages).toEqual([
          ...systemMessages,
          ...conversation.messages.slice(-20),
          { role: ChatRole.User, content: '今回の質問' },
        ]);
      });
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

    describe('クライアント切断（AbortSignal）', () => {
      /**
       * 既存会話をモックして service を再生成するヘルパー
       */
      async function prepareConversation(): Promise<Conversation> {
        const conversation: Conversation = {
          id: 'conv-1',
          characterId: 'char-1',
          messages: [],
        };
        await buildService();
        conversationFindById.mockResolvedValue(conversation);
        return conversation;
      }

      it('AbortSignalがLlmService.chatStreamまで伝播される', async () => {
        await prepareConversation();

        const controller = new AbortController();
        const request = new ChatRequestDto();
        request.message = '質問';
        request.conversationId = 'conv-1';

        await service.chatStream(request, () => {}, controller.signal);

        expect(llmChatStream).toHaveBeenCalledTimes(1);
        // 第3引数に渡された AbortSignal がそのまま伝播していること
        expect(llmChatStream.mock.calls[0][2]).toBe(controller.signal);
      });

      it('切断によりLLM呼び出しが中断された場合、未完成のassistantメッセージを保存しない', async () => {
        await prepareConversation();

        const controller = new AbortController();
        // 切断は LLM 呼び出し中に発生する想定
        llmChatStream.mockImplementation(() => {
          controller.abort();
          return Promise.reject(
            Object.assign(new Error('The user aborted a request'), {
              name: 'AbortError',
            }),
          );
        });

        const request = new ChatRequestDto();
        request.message = '質問';
        request.conversationId = 'conv-1';

        await expect(
          service.chatStream(request, () => {}, controller.signal),
        ).rejects.toThrow('The user aborted a request');

        // ユーザーメッセージのみ保存され、assistantメッセージは保存されない
        expect(addMessage).toHaveBeenCalledTimes(1);
        expect(addMessage).toHaveBeenNthCalledWith(1, 'conv-1', {
          role: ChatRole.User,
          content: '質問',
        });
      });

      it('abort後にLLMが完了した場合でも、未完成の応答を保存せずresponseがnullで返る', async () => {
        await prepareConversation();

        const controller = new AbortController();
        const request = new ChatRequestDto();
        request.message = '質問';
        request.conversationId = 'conv-1';

        // LLM 呼び出しの完了直前に切断された状態を再現する
        const promise = service.chatStream(request, () => {}, controller.signal);
        // chatStream 内の await 解決前に abort 済み状態にする
        controller.abort();
        const result = await promise;

        expect(result).toEqual({
          conversationId: 'conv-1',
          response: null,
        });
        // ユーザーメッセージのみ保存され、assistantメッセージは保存されない
        expect(addMessage).toHaveBeenCalledTimes(1);
        expect(addMessage).toHaveBeenNthCalledWith(1, 'conv-1', {
          role: ChatRole.User,
          content: '質問',
        });
      });

      it('signal未指定時は従来どおり応答が保存される（正常完了時の挙動不変）', async () => {
        await prepareConversation();

        const request = new ChatRequestDto();
        request.message = '質問';
        request.conversationId = 'conv-1';

        const result = await service.chatStream(request, () => {});

        expect(result).toEqual({
          conversationId: 'conv-1',
          response: {
            message: { role: ChatRole.Assistant, content: 'llm応答' },
            model: 'test-model',
          },
        });
        // ユーザーメッセージとassistantメッセージの2件が保存される
        expect(addMessage).toHaveBeenCalledTimes(2);
        expect(addMessage).toHaveBeenNthCalledWith(2, 'conv-1', {
          role: ChatRole.Assistant,
          content: 'llm応答',
        });
      });
    });
  });
});
