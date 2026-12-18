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
