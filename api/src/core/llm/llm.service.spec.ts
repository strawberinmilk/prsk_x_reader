import { Test, TestingModule } from '@nestjs/testing';
import { LlmService } from './llm.service';
import { OllamaProvider } from './providers/ollama.provider';
import { StrataProvider } from './providers/strata.provider';

describe('LlmService', () => {
  let service: LlmService;

  const mockProviders = [
    {
      provide: OllamaProvider.TOKEN,
      useValue: { name: 'ollama', chat: jest.fn() },
    },
    {
      provide: StrataProvider.TOKEN,
      useValue: { name: 'strata', chat: jest.fn() },
    },
  ];

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [LlmService, ...mockProviders],
    }).compile();

    service = module.get<LlmService>(LlmService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should select strata by default', () => {
    // @ts-ignore: テスト用の内部アクセス
    expect(service['provider'].name).toBe('strata');
  });

  it('should select provider by LLM_PROVIDER env', async () => {
    process.env.LLM_PROVIDER = 'ollama';
    const module: TestingModule = await Test.createTestingModule({
      providers: [LlmService, ...mockProviders],
    }).compile();

    const ollamaService = module.get<LlmService>(LlmService);
    // @ts-ignore: テスト用の内部アクセス
    expect(ollamaService['provider'].name).toBe('ollama');
    delete process.env.LLM_PROVIDER;
  });
});