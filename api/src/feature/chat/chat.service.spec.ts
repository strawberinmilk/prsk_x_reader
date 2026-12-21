import { Test, TestingModule } from '@nestjs/testing';
import { ChatService } from './chat.service';
import { LlmService } from 'src/core/llm/llm.service';
import { CharacterService } from 'src/lore/character/character.service';
import { PromptService } from 'src/core/prompt/prompt.service';
import { ConversationService } from 'src/core/conversation/conversation.service';

describe('ChatService', () => {
  let service: ChatService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChatService,
        {
          provide: LlmService,
          useValue: {},
        },
        {
          provide: CharacterService,
          useValue: {},
        },
        {
          provide: PromptService,
          useValue: {},
        },
        {
          provide: ConversationService,
          useValue: {},
        },
      ],
    }).compile();

    service = module.get<ChatService>(ChatService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
