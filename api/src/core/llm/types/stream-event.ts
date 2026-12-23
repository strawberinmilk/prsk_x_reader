import { ChatRole } from './chat-message';

/**
 * ストリーミング応答のイベント種別
 * LLMから届いた断片を種別ごとに分類して downstream に流す
 */
export enum StreamEventType {
  /** Thinking（推論）内容の断片 */
  Thinking = 'thinking',
  /** 応答本文の断片 */
  Content = 'content',
  /** 生成完了時の統計情報（トークン数・生成速度） */
  Done = 'done',
  /** エラー発生 */
  Error = 'error',
}

/** ストリーミングイベント共通のペイロード */
export interface StreamEvent {
  type: StreamEventType;
  /** thinking / content の場合に設定されるテキスト断片 */
  delta?: string;
  /** done の場合に設定される統計情報 */
  stats?: StreamStats;
  /** error の場合に設定されるエラー内容 */
  error?: string;
}

/** 生成完了時の統計情報 */
export interface StreamStats {
  model: string;
  /** 生成された本文・thinking のトークン数 */
  completionTokens?: number;
  /** 生成された合計トークン数（thinking 含む） */
  totalTokens?: number;
  /** 応答本文の文字数 */
  contentChars?: number;
  /** 生成時間（ミリ秒） */
  elapsedMs?: number;
  /** 出力速度（トークン数 / 秒） */
  tokensPerSec?: number;
}

/**
 * プロバイダがストリーミング応答を発生させるコールバック
 * プロバイダは LLM から受けた断片をそのままこのコールバックに流す
 */
export type StreamCallback = (event: StreamEvent) => void;

/**
 * 会話履歴への保存用メッセージ（thinking を含む場合がある）
 */
export interface CompleteMessage {
  role: ChatRole;
  content: string;
  /** Thinking（推論）の内容。なければ undefined */
  thinking?: string;
}
