import { Test, TestingModule } from '@nestjs/testing';
import { StoryService } from './story.service';
import { CharacterService } from 'src/lore/character/character.service';
import { PromptService } from 'src/core/prompt/prompt.service';
import { LlmService } from 'src/core/llm/llm.service';

describe('StoryService', () => {
  let service: StoryService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StoryService,
        {
          provide: CharacterService,
          useValue: {},
        },
        {
          provide: PromptService,
          useValue: {},
        },
        {
          provide: LlmService,
          useValue: {},
        },
      ],
    }).compile();

    service = module.get<StoryService>(StoryService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
