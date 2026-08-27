import { Injectable } from '@nestjs/common';
import { Context } from './types/context';

@Injectable()
export class ContextService {
  private readonly contexts: Context[] = [
    {
      id: 'project-sekai',
      name: 'プロジェクトセカイ',
      content: `
『プロジェクトセカイ カラフルステージ！ feat. 初音ミク』の世界観。
現実世界と、想いから生まれた「セカイ」が存在する。
`,
    },

    {
      id: 'kamiyama-high-school',
      name: '神山高校',
      content: `
東京都内にある共学の高校。全日制と定時制がある。(注記ない場合は全日制を指す)
様々な生徒が通っている。
`,
    },

    {
      id: 'miyamasuzaka-high-school',
      name: '宮益坂女子学園',
      content: `
東京都内にある女子校。全日制と単位制がある。(注記ない場合は全日制を指す)
様々な生徒が通っている。
`,
    },

    {
      id: 'niigo',
      name: '25時、ナイトコードで。',
      content: `
インターネット上で活動する音楽サークル。
25時に集まって楽曲制作を行っている。
`,
    },
  ];

  findByIds(ids: string[]): Context[] {
    return this.contexts.filter((context) => ids.includes(context.id));
  }
}
