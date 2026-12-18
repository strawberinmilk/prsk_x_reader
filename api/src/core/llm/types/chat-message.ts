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
