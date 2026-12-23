import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { Context } from './types/context';
import { ContextEntity } from './entities/context.entity';

/**
 * コンテキスト（世界観設定）の永続化サービス
 * TypeORM の ContextRepository を経由して contexts テーブルを操作する
 * 初回起動時は既定のコンテキストを seed として投入する
 */
@Injectable()
export class ContextService implements OnModuleInit {
  constructor(
    @InjectRepository(ContextEntity)
    private readonly contextRepository: Repository<ContextEntity>,
  ) {}

  /**
   * モジュール初期化時に既定のコンテキストを seed する
   * 初回起動時のみ投入し、完了を await してから初期化を終える
   */
  async onModuleInit(): Promise<void> {
    const count = await this.contextRepository.count();
    if (count === 0) {
      await this.seedDefaultContexts();
    }
  }

  /**
   * 全コンテキストを取得する
   * @returns コンテキストのリスト
   */
  async findAll(): Promise<Context[]> {
    const entities = await this.contextRepository.find();
    return entities.map((entity) => this.toDomain(entity));
  }

  /**
   * IDに基づいてコンテキストを取得する
   * @param id コンテキストID
   * @returns コンテキスト（存在しない場合は null）
   */
  async findById(id: string): Promise<Context | null> {
    const entity = await this.contextRepository.findOne({ where: { id } });

    if (!entity) {
      return null;
    }

    return this.toDomain(entity);
  }

  /**
   * IDsに基づいてコンテキストのリストを取得する
   * In() 検索はDB側の並び順が保証されないため、指定順（idsの順）に並べ替えて返す
   * 存在しないIDが混在していても該当分はスキップし、例外にはしない
   * @param ids コンテキストIDのリスト
   * @returns コンテキストのリスト（idsの指定順）
   */
  async findByIds(ids: string[]): Promise<Context[]> {
    if (ids.length === 0) {
      return [];
    }

    const entities = await this.contextRepository.find({
      where: { id: In(ids) },
    });

    const contextsById = new Map<string, Context>();
    for (const entity of entities) {
      contextsById.set(entity.id, this.toDomain(entity));
    }

    // idsの指定順に整形する（重複IDは最初の出現のみ採用、未存在IDはスキップ）
    const ordered: Context[] = [];
    for (const id of ids) {
      const context = contextsById.get(id);
      if (context !== undefined) {
        ordered.push(context);
      }
    }

    return ordered;
  }

  /**
   * コンテキストを新規作成する
   * @param context 作成するコンテキスト
   * @returns 作成されたコンテキスト
   */
  async create(context: Context): Promise<Context> {
    await this.contextRepository.save({
      id: context.id,
      name: context.name,
      content: context.content,
    });

    return context;
  }

  /**
   * コンテキストを更新する
   * @param id 更新対象のコンテキストID
   * @param context 更新する内容（id は無視される）
   * @returns 更新されたコンテキスト（存在しない場合は null）
   */
  async update(
    id: string,
    context: Omit<Context, 'id'>,
  ): Promise<Context | null> {
    const entity = await this.contextRepository.findOne({ where: { id } });

    if (!entity) {
      return null;
    }

    entity.name = context.name;
    entity.content = context.content;

    await this.contextRepository.save(entity);

    return { id, ...context };
  }

  /**
   * コンテキストを削除する
   * @param id 削除対象のコンテキストID
   */
  async remove(id: string): Promise<void> {
    await this.contextRepository.delete(id);
  }

  /**
   * エンティティをドメイン型に変換する
   * @param entity 変換元エンティティ
   * @returns ドメイン型のコンテキスト
   */
  private toDomain(entity: ContextEntity): Context {
    return {
      id: entity.id,
      name: entity.name,
      content: entity.content,
    };
  }

  /**
   * 既定のコンテキストをDBに投入する
   */
  private async seedDefaultContexts(): Promise<void> {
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

    await this.contextRepository.save(
      defaults.map((context) => ({
        id: context.id,
        name: context.name,
        content: context.content,
      })),
    );
  }
}
