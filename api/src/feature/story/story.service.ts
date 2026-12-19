import { Injectable } from '@nestjs/common';
import { CharacterService } from 'src/lore/character/character.service';
import { ContextService } from 'src/lore/context/context.service';
import { PromptService } from 'src/core/prompt/prompt.service';
import { LlmService } from 'src/core/llm/llm.service';
import { ChatRole } from 'src/core/llm/types/chat-message';
import { Scene } from './types/scene';

@Injectable()
export class StoryService {
  constructor(
    private readonly characterService: CharacterService,
    private readonly contextService: ContextService,
    private readonly promptService: PromptService,
    private readonly llmService: LlmService,
  ) {}

  async generate(characterIds: string[], userPrompt: string): Promise<Scene> {
    const characters = await Promise.all(
      characterIds.map((id) => this.characterService.findById(id)),
    );

    const systemPrompt = await this.promptService.buildScenePrompt(characters);

    const response = await this.llmService.chat([
      {
        role: ChatRole.System,
        content: systemPrompt,
      },
      {
        role: ChatRole.User,
        content: userPrompt,
      },
    ]);

    return JSON.parse(response.message.content) as Scene;
  }
}
