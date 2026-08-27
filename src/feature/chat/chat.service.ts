import { Injectable } from '@nestjs/common';
import { CharacterService } from 'src/lore/character/character.service';
import { ContextService } from 'src/lore/context/context.service';
import { PromptService } from 'src/core/prompt/prompt.service';
import { LlmService } from 'src/core/llm/llm.service';
import { ConversationService } from 'src/core/conversation/conversation.service';
import { ChatMessage } from 'src/core/llm/types/chat-message';

@Injectable()
export class ChatService {
  constructor(
    private readonly llmService: LlmService,
    private readonly characterService: CharacterService,
    private readonly contextService: ContextService,
    private readonly promptService: PromptService,
    private readonly conversationService: ConversationService,
  ) {}

  async chat(conversationId: string, message: string) {
    const conversation = this.conversationService.findById(conversationId);

    const character = this.characterService.findById(conversation.characterId);

    const contexts = this.contextService.findByIds(character.contextIds);

    const systemMessage: ChatMessage = {
      role: 'system',
      content: this.promptService.buildCharacterPrompt(character, contexts),
    };

    const userMessage: ChatMessage = {
      role: 'user',
      content: message,
    };

    this.conversationService.addMessage(conversationId, userMessage);

    const messages: ChatMessage[] = [systemMessage, ...conversation.messages];

    const response = await this.llmService.chat(messages);

    this.conversationService.addMessage(conversationId, {
      role: 'assistant',
      content: response,
    });

    return {
      conversationId,
      response,
    };
  }
}
