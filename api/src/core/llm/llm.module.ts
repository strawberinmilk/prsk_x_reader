import { Module } from '@nestjs/common';
import { LlmService } from './llm.service';
import { OllamaProvider } from './providers/ollama.provider';
import { StrataProvider } from './providers/strata.provider';

@Module({
  providers: [
    LlmService,
    // 全プロバイダを登録し、LlmService が LLM_PROVIDER 環境変数で選択する
    { provide: OllamaProvider.TOKEN, useClass: OllamaProvider },
    { provide: StrataProvider.TOKEN, useClass: StrataProvider },
  ],
  exports: [LlmService],
})
export class LlmModule {}
