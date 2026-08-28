import { BadRequestException, Injectable } from '@nestjs/common';
import { CharacterService } from 'src/lore/character/character.service';
import { ContextService } from 'src/lore/context/context.service';
import { PromptService } from 'src/core/prompt/prompt.service';
import { LlmService } from 'src/core/llm/llm.service';
import { ConversationService } from 'src/core/conversation/conversation.service';
import { ChatMessage } from 'src/core/llm/types/chat-message';
import { ChatRequestDto } from './types/chat.dto';
import { Conversation } from 'src/core/conversation/types/conversation';

@Injectable()
export class ChatService {
  constructor(
    private readonly llmService: LlmService,
    private readonly characterService: CharacterService,
    private readonly contextService: ContextService,
    private readonly promptService: PromptService,
    private readonly conversationService: ConversationService,
  ) {}

  async chat(request: ChatRequestDto) {
    // 会話IDとキャラクターIDのバリデーション
    if (!request.characterId && !request.conversationId) {
      throw new BadRequestException(
        'キャラクターIDもしくは会話IDを指定してください。',
      );
    }

    // 会話履歴の復元または新規作成
    let conversation: Conversation;

    if (request.conversationId) {
      conversation = this.conversationService.findById(request.conversationId);
    } else {
      conversation = this.conversationService.create(request.characterId);
    }

    // キャラクター情報の取得
    const character = this.characterService.findById(conversation.characterId);

    // プロンプトの取得
    const systemMessage: ChatMessage = {
      role: 'system',
      content: this.promptService.buildCharacterPrompt(character),
    };

    // ユーザメッセージの整形
    const userMessage: ChatMessage = {
      role: 'user',
      content: request.message,
    };
    this.conversationService.addMessage(conversation.id, userMessage);

    const messages: ChatMessage[] = [systemMessage, ...conversation.messages];

    const response = await this.llmService.chat(messages);

    this.conversationService.addMessage(conversation.id, {
      role: 'assistant',
      content: response,
    });

    return {
      conversationId: conversation.id,
      response,
    };
  }
}
