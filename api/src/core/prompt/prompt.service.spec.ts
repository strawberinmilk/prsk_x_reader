import { Test, TestingModule } from '@nestjs/testing';
import { PromptService } from './prompt.service';
import { ContextService } from 'src/lore/context/context.service';

describe('PromptService', () => {
  let service: PromptService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PromptService,
        {
          provide: ContextService,
          useValue: {},
        },
      ],
    }).compile();

    service = module.get<PromptService>(PromptService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
