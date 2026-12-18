import { Injectable } from '@nestjs/common';
import { Context } from './types/context';
import { CoreSqliteService } from 'src/core/sqlite/sqlite.service';

/**
 * コンテキスト（世界観設定）の永続化サービス
 * SQLite（app.db）の contexts テーブルを操作する
 * 初回起動時は既定のコンテキストを seed として投入する
 */
@Injectable()
export class ContextService {
  constructor(private readonly sqliteService: CoreSqliteService) {
    // テーブル作成
    this.sqliteService.exec(`
      CREATE TABLE IF NOT EXISTS contexts (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        content TEXT NOT NULL
      );
    `);

    // 初回起動時のみ seed を投入する
    const count = this.sqliteService
      .prepare('SELECT COUNT(*) AS cnt FROM contexts')
      .get() as { cnt?: number } | undefined;

    if (!count || count.cnt === 0) {
      this.seedDefaultContexts();
    }
  }

  /**
   * 全コンテキストを取得する
   * @returns コンテキストのリスト
   */
  findAll(): Context[] {
    const rows = this.sqliteService
      .prepare('SELECT id, name, content FROM contexts')
      .all() as { id: string; name: string; content: string }[];

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      content: row.content,
    }));
  }

  /**
   * IDに基づいてコンテキストを取得する
   * @param id コンテキストID
   * @returns コンテキスト（存在しない場合は null）
   */
  findById(id: string): Context | null {
    const row = this.sqliteService
      .prepare('SELECT id, name, content FROM contexts WHERE id = ?')
      .get(id) as { id: string; name: string; content: string } | undefined;

    if (!row) {
      return null;
    }

    return {
      id: row.id,
      name: row.name,
      content: row.content,
    };
  }

  /**
   * IDsに基づいてコンテキストのリストを取得する
   * @param ids コンテキストIDのリスト
   * @returns コンテキストのリスト
   */
  findByIds(ids: string[]): Context[] {
    if (ids.length === 0) {
      return [];
    }

    const placeholders = ids.map(() => '?').join(',');
    const rows = this.sqliteService
      .prepare(`SELECT id, name, content FROM contexts WHERE id IN (${placeholders})`)
      .all(...ids) as { id: string; name: string; content: string }[];

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      content: row.content,
    }));
  }

  /**
   * コンテキストを新規作成する
   * @param context 作成するコンテキスト
   * @returns 作成されたコンテキスト
   */
  create(context: Context): Context {
    this.sqliteService
      .prepare('INSERT INTO contexts (id, name, content) VALUES (?, ?, ?)')
      .run(context.id, context.name, context.content);

    return context;
  }

  /**
   * コンテキストを更新する
   * @param id 更新対象のコンテキストID
   * @param context 更新する内容（id は無視される）
   * @returns 更新されたコンテキスト
   */
  update(id: string, context: Omit<Context, 'id'>): Context {
    const existing = this.findById(id);
    if (!existing) {
      return null;
    }

    this.sqliteService
      .prepare('UPDATE contexts SET name = ?, content = ? WHERE id = ?')
      .run(context.name, context.content, id);

    return { id, ...context };
  }

  /**
   * コンテキストを削除する
   * @param id 削除対象のコンテキストID
   */
  remove(id: string): void {
    this.sqliteService.prepare('DELETE FROM contexts WHERE id = ?').run(id);
  }

  /**
   * 既定のコンテキストをDBに投入する
   */
  private seedDefaultContexts(): void {
    const defaults: Context[] = [
      {
        id: 'project-sekai',
        name: 'プロジェクトセカイ',
        content: `
## 世界観: プロジェクトセカイ

この世界には「セカイ」と呼ばれる、心から生まれた不思議な空間が存在する。

セカイは、人の本当の想いや感情が形になって生まれる。
そのため、セカイごとに雰囲気や景色、存在するものが異なる。

セカイには、それぞれの世界に以下の「バーチャル・シンガー」が存在している。

- ミク
- リン
- レン
- ルカ
- メイコ
- カイト

バーチャル・シンガーは、セカイの人物の想いに寄り添い、
その人物が自分自身の想いと向き合う手助けをする。

セカイは現実世界とは異なる場所だが、現実世界の人物の心と密接に関係している。

セカイへは、「untitled」という曲を再生することで入ることができる。

全人類がセカイにアクセスできるわけではなく、セカイを持っている人物のみが入ることができる。
また、セカイを持っている人物以外は世界の存在を知らない。

登場人物がセカイについて話す場合、
単なるファンタジー世界としてではなく、
「その人物の想いが形になった場所」として扱う。

登場人物はみな東京のシブヤに住む高校生。
一人ひとりの形で音楽や自分自身と向き合っている。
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
## 所属ユニット: 25時、ナイトコードで。

宵崎奏、朝比奈まふゆ、東雲絵名、暁山瑞希の4人による音楽サークル。

主にオンライン上のボイスチャットツール「ナイトコード」を使って活動している。

活動時間は25時、つまり深夜1時頃から。

メンバーはそれぞれ、
奏: 作曲
まふゆ: 作詞
絵名: イラスト
瑞希: MV
を担当している。

4人は基本的にオンラインで交流しており、
それぞれ異なる事情や悩みを抱えながら活動している。

ニーゴのメンバーは、まふゆの想いから生まれた「何もないセカイ」に行くことができる。
`,
      },
    ];

    for (const context of defaults) {
      this.create(context);
    }
  }
}