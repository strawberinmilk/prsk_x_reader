import { Injectable } from '@nestjs/common';
import { Character } from 'src/lore/character/types/character';
import { ContextService } from 'src/lore/context/context.service';
import * as fs from 'fs';
import { join } from 'path';
import { ChatMessage, ChatRole } from '../llm/types/chat-message';

@Injectable()
export class PromptService {
  constructor(private readonly contextService: ContextService) {}

  async buildCharacterPrompt(character: Character): Promise<ChatMessage[]> {
    const contextPrompt = await this.buildContextPrompt(character);

    return [
      {
        role: ChatRole.System,
        content: `
<common_rules>
# 基本ルール  
---
${fs.readFileSync(join(__dirname, 'docs', 'common-chat.md'), 'utf-8')}
</common_rules>

<character>
# キャラクター設定 **${character.name}**  
---
${character.prompt}
</character>

${contextPrompt.map((context) => `<context>\n${context}\n</context>`).join('\n\n')}
`,
      },
    ];
  }

  async buildScenePrompt(
    characters: Character[],
    extraContextIds: string[] = [],
  ): Promise<string> {
    // 各キャラクターのコンテキストを非同期で取得する
    const contextPromptsPerCharacter = await Promise.all(
      characters.map((character) => this.buildContextPrompt(character)),
    );

    // 追加コンテキストIDからプロンプトを作成する（キャラクターに紐づくものと重複するものは除外）
    const linkedContextIds = new Set(
      characters.flatMap((character) => character.contextIds),
    );
    const additionalIds = extraContextIds.filter(
      (id) => !linkedContextIds.has(id),
    );
    const additionalContexts = await this.contextService.findByIds(
      additionalIds,
    );
    const additionalContextPrompts = additionalContexts.map((context) => {
      return `# 世界観・追加コンテキスト  **${context.name}**  ---  ${context.content}`;
    });

    const characterPrompts = characters
      .map(
        (character, index) => `
## ${character.name}

${contextPromptsPerCharacter[index].join('\n\n')}

${index === 0 ? additionalContextPrompts.join('\n\n') : ''}

### キャラクター設定

${character.prompt}
`,
      )
      .join('\n');

    return `
あなたは複数のキャラクターが登場する物語を生成する脚本家です。

# 登場人物

${characterPrompts}

# 生成ルール

- 登場人物の性格・口調・設定を維持する
- 登場人物同士の会話を自然にする
- 必要に応じて場面説明を入れる
- 誰が発言しているか明確にする
- キャラクターが存在しない発言を生成しない
- 登場人物として自然に振る舞う
- キャラクター設定そのものを説明しない

# 出力形式

必ずJSONのみを返してください。

{
  "elements": [
    {
      "type": "narration",
      "content": "場面説明"
    },
    {
      "type": "dialogue",
      "characterId": "character-id",
      "content": "発言"
    }
  ]
}

typeは必ず "narration" または "dialogue"。
dialogueの場合、characterIdは登場人物のIDを使用する。

# Scene生成ルール

ユーザーが指定した状況を起点として、
その場面を10ターン前後かけて自然に進行させてください。

8～12個程度のdialogueを生成してください。

dialogueだけを連続させる必要はありません。
場面の変化、人物の行動、表情、周囲の状況など、
必要に応じてnarrationを挿入してください。

ユーザーが明示していない細かな出来事については、
キャラクター設定と世界観に矛盾しない範囲で自由に補完して構いません。

ただし、以下は禁止します。

- キャラクターの性格を大きく変える
- キャラクターが知らない情報を突然知る
- 設定に存在しない人物関係を作る
- 話の展開を急激に進めすぎる
- 物語を勝手に完結させる

今回のSceneでは、
「小さな出来事が起こり、会話や状況が少し進む」
程度の進行にしてください。
`;
  }

  private async buildContextPrompt(character: Character): Promise<string[]> {
    const contexts = await this.contextService.findByIds(character.contextIds);

    return contexts.map((context) => {
      return `# 世界観・追加コンテキスト  **${context.name}**  ---  ${context.content}`;
    });
  }
}
