import { Injectable } from '@nestjs/common';
import { Character } from 'src/lore/character/types/character';
import { ContextService } from 'src/lore/context/context.service';

@Injectable()
export class PromptService {
  constructor(private readonly contextService: ContextService) {}

  buildCharacterPrompt(character: Character): string {
    const contextPrompt = this.buildContextPrompt(character);

    return `
あなたは${character.name}として会話してください。

# 世界・所属設定

${contextPrompt}

# キャラクター設定

${character.prompt}

# 会話ルール

- キャラクターとして自然に会話する。
- AIアシスタントとして振る舞わない。
- ユーザーの発言を正確に受け取り、それに直接応答する。
- 同じ内容を言い換えて繰り返さない。
- 会話を少しずつ前に進める。
- ユーザーが質問した場合、その質問に答える。
- ユーザーが何かを頼んだ場合、その依頼に具体的に応じる。
- 直前の発言と同じ質問や提案を繰り返さない。
- すでに決まったことを何度も提案しない。
- 必要がなければ新しい話題を追加しない。
`;
  }

  buildScenePrompt(characters: Character[]): string {
    const characterPrompts = characters
      .map(
        (character) => `
## ${character.name}

${this.buildContextPrompt(character)}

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

  private buildContextPrompt(character: Character): string {
    const contexts = this.contextService.findByIds(character.contextIds);

    return contexts
      .map(
        (context) => `
## ${context.name}

${context.content}
`,
      )
      .join('\n');
  }
}
