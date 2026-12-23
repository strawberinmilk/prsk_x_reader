import { BadRequestException, Injectable } from '@nestjs/common';
import { ChatRole, ChatResponse } from 'src/core/llm/types/chat-message';
import { CharacterService } from 'src/lore/character/character.service';
import { PromptService } from 'src/core/prompt/prompt.service';
import { LlmService } from 'src/core/llm/llm.service';
import { ConversationService } from 'src/core/conversation/conversation.service';
import { ChatMessage } from 'src/core/llm/types/chat-message';
import {
  CompleteMessage,
  StreamCallback,
} from 'src/core/llm/types/stream-event';
import { ChatRequestDto } from './types/chat.dto';
import { Conversation } from 'src/core/conversation/types/conversation';

@Injectable()
export class ChatService {
  /** LLMへ送る会話履歴の上限（直近N件）。環境変数 HISTORY_LIMIT で変更可能 */
  private readonly historyLimit = Number(process.env.HISTORY_LIMIT ?? 20);

  constructor(
    private readonly llmService: LlmService,
    private readonly characterService: CharacterService,
    private readonly promptService: PromptService,
    private readonly conversationService: ConversationService,
  ) {}

  /**
   * 一対一チャットをストリーミングで実行する
   * LLMから届いた断片を onEvent 経由で呼び出し元（SSE等）へ中継する
   * @param request チャットリクエスト
   * @param onEvent ストリーミングイベントを受け取るコールバック
   * @param signal 外部中断用 AbortSignal（クライアント切断時に LLM 生成を中止する）
   * @returns 会話IDと生成された応答（中断された場合は response が null）
   */
  async chatStream(
    request: ChatRequestDto,
    onEvent: StreamCallback,
    signal?: AbortSignal,
  ): Promise<{ conversationId: string; response: ChatResponse | null }> {
    // 会話IDとキャラクターIDのバリデーション
    if (!request.characterId && !request.conversationId) {
      throw new BadRequestException(
        'キャラクターIDもしくは会話IDを指定してください。',
      );
    }

    // 会話履歴の復元または新規作成
    let conversation: Conversation;

    // カンバセーションの取得または作成
    if (request.conversationId) {
      conversation = await this.conversationService.findById(
        request.conversationId,
      );
    } else {
      // characterId は上記のバリデーションで undefined でないことが保証されている
      conversation = await this.conversationService.create(
        request.characterId!,
      );
    }

    // キャラクター情報の取得
    const character = await this.characterService.findById(
      conversation.characterId,
    );

    // システムメッセージの作成
    const systemMessage: ChatMessage[] =
      await this.promptService.buildCharacterPrompt(character);

    // ユーザメッセージの整形
    const userMessage: ChatMessage = {
      role: ChatRole.User,
      content: request.message,
    };

    // カンバセーションにユーザーメッセージを追加する
    await this.conversationService.addMessage(conversation.id, userMessage);

    // システムメッセージと会話履歴をまとめてLLMに送信する
    // findById で復元した履歴には今回の userMessage が含まれないため、
    // 送信時は会話履歴の末尾に今回のメッセージを追加して整合させる
    // 会話履歴は直近 historyLimit 件のみに切り捨てる（DB上の履歴は削除しない）
    const history =
      this.historyLimit > 0
        ? conversation.messages.slice(-this.historyLimit)
        : conversation.messages;
    const messages: ChatMessage[] = [
      ...systemMessage,
      ...history,
      userMessage,
    ];

    // LLMにストリーミング送信する（断片は onEvent 経由で中継）
    // クライアント切断で abort されると例外になるため、
    // 以降の応答保存は実行されず未完成の応答は DB に残らない
    const result = await this.llmService.chatStream(messages, onEvent, signal);

    // abort された後に完了した場合でも、未完成の応答は保存しない
    if (signal?.aborted) {
      return {
        conversationId: conversation.id,
        response: null,
      };
    }

    // thinking を含む完全なメッセージをカンバセーションに追加する
    const completeMessage: CompleteMessage = {
      role: ChatRole.Assistant,
      content: result.content,
      ...(result.thinking ? { thinking: result.thinking } : {}),
    };
    await this.conversationService.addMessage(conversation.id, completeMessage);

    return {
      conversationId: conversation.id,
      response: {
        message: { role: ChatRole.Assistant, content: result.content },
        model: result.model,
      },
    };
  }
}
