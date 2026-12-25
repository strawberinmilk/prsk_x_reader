import { BadRequestException, Injectable } from '@nestjs/common';
import { CharacterService } from 'src/lore/character/character.service';
import { PromptService } from 'src/core/prompt/prompt.service';
import { LlmService } from 'src/core/llm/llm.service';
import { ChatRole } from 'src/core/llm/types/chat-message';
import { Scene } from './types/scene';

@Injectable()
export class StoryService {
  constructor(
    private readonly characterService: CharacterService,
    private readonly promptService: PromptService,
    private readonly llmService: LlmService,
  ) {}

  async generate(
    characterIds: string[],
    userPrompt: string,
    extraContextIds: string[] = [],
  ): Promise<Scene> {
    const characters = await Promise.all(
      characterIds.map((id) => this.characterService.findById(id)),
    );

    const systemPrompt = await this.promptService.buildScenePrompt(
      characters,
      extraContextIds,
    );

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

    return this.parseScene(response.message.content);
  }

  /**
   * LLM 出力から Scene を安全にパースする
   * コードフェンスの除去、波括弧部分の切り出しを行い、
   * それでも失敗した場合は BadRequestException にラップする
   * @param content LLM が返した生コンテンツ
   * @returns パース済みの Scene
   */
  private parseScene(content: string): Scene {
    const candidates = this.extractJsonCandidates(content);

    for (const candidate of candidates) {
      try {
        const parsed = JSON.parse(candidate) as Scene;
        if (this.isValidScene(parsed)) {
          return parsed;
        }
      } catch {
        // 不正な候補は次の候補を試す
      }
    }

    throw new BadRequestException(
      'LLM の応答を JSON として解析できませんでした。',
    );
  }

  /**
   * 生コンテンツから JSON 候補を多数取り出し、優先度の高い順に返す
   * 1. コードフェンス内のコンテンツ
   * 2. 最初の { から対応する } まで
   * 3. 最初の { から末尾の } まで(ネストが壊れている場合の救済)
   * @param content LLM が返した生コンテンツ
   * @returns JSON 候補のリスト
   */
  private extractJsonCandidates(content: string): string[] {
    const candidates: string[] = [];

    // コードフェンス(```json ... ``` 等)の中身を取り出す
    const fencePattern = /```(?:json)?\s*([\s\S]*?)```/gi;
    let match: RegExpExecArray | null;
    while ((match = fencePattern.exec(content)) !== null) {
      candidates.push(match[1]);
    }

    // 最初の { から対応する } まで(波括弧のネストを数える)
    const start = content.indexOf('{');
    if (start !== -1) {
      let depth = 0;
      for (let i = start; i < content.length; i++) {
        if (content[i] === '{') {
          depth++;
        } else if (content[i] === '}') {
          depth--;
          if (depth === 0) {
            candidates.push(content.slice(start, i + 1));
            break;
          }
        }
      }
    }

    // 最初の { から最後の } まで(閉じ括弧が欠けている場合の救済)
    const lastBrace = content.lastIndexOf('}');
    if (start !== -1 && lastBrace > start) {
      const greedy = content.slice(start, lastBrace + 1);
      if (!candidates.includes(greedy)) {
        candidates.push(greedy);
      }
    }

    return candidates;
  }

  /**
   * Scene として妥当な構造かを検証する
   * @param scene 検証対象のパース済みオブジェクト
   * @returns 妥当な場合は true
   */
  private isValidScene(scene: Scene): boolean {
    return (
      typeof scene === 'object' &&
      scene !== null &&
      Array.isArray(scene.elements) &&
      Array.isArray(scene.characterIds)
    );
  }
}
