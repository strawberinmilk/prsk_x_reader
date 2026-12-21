export enum ChatRole {
  System = 'system',
  User = 'user',
  Assistant = 'assistant',
}

// export type ChatRole = 'system' | 'user' | 'assistant';

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

/**
 * プロバイダ共通の応答形式
 * 各プロバイダはこの形に変換して返す
 */
export interface ChatResponse {
  message: ChatMessage;
  model: string;
}

/** OpenAI互換API（strata）のチャットレスポンス */
export interface OpenAIChatResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: {
    index: number;
    message: { role: ChatRole; content: string };
    finish_reason: string | null;
  }[];
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

/** OpenAI互換API（strata）のストリーミングチャンク */
export interface OpenAIChatCompletionChunk {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: {
    index: number;
    /** 応答本文の断片 */
    delta: {
      role?: ChatRole;
      content?: string;
      /** reasoning モデルが返す thinking（推論）断片 */
      reasoning?: string;
      reasoning_content?: string;
    };
    finish_reason: string | null;
  }[];
  /** 一部のモデルは最終チャンクで usage を返す */
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

/** Ollama /api/chat ストリーミングの1行分（NDJSON） */
export interface OllamaChatStreamChunk {
  model: string;
  created_at: string;
  message: {
    role: ChatRole;
    /** 応答本文の断片 */
    content: string;
    /** thinking モデルが返す thinking（推論）断片 */
    thinking?: string;
  };
  done: boolean;
  done_reason?: string;
  total_duration?: number;
  load_duration?: number;
  prompt_eval_count?: number;
  prompt_eval_duration?: number;
  eval_count?: number;
  eval_duration?: number;
}

export interface OllamaChatResponse {
  message: ChatMessage;
  model: string;
  created_at: string;
  done: boolean;
  done_reason: string;
  total_duration: number;
  load_duration: number;
  prompt_eval_count: number;
  prompt_eval_duration: number;
  eval_count: number;
  eval_duration: number;
}
