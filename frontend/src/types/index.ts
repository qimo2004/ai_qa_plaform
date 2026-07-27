export interface UserInfo {
  id: number;
  username: string;
  email: string;
  created_at: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
}

export interface ChatMessage {
  id: number;
  conversation_id: string;
  model_name: string;
  question: string;
  answer: string | null;
  image_url: string | null;
  created_at: string;
}

export interface SendMessageRequest {
  question: string;
  model_name?: string;
  parent_id?: number | null;
  image_url?: string;
}

export interface Conversation {
  id: number;
  conversation_id: string;
  model_name: string;
  question: string;
  answer: string | null;
  created_at: string;
  updated_at: string;
}

export interface ConversationListResponse {
  conversations: Conversation[];
  total: number;
  page: number;
  page_size: number;
}

export interface ModelInfo {
  name: string;
  provider: string;
  description: string;
  enabled: boolean;
}

// 文件相关
export interface FileInfo {
  id: number;
  filename: string;
  original_name: string;
  file_path: string;
  mime_type: string | null;
  size: number;
  created_at: string;
}

// Prompt 模板
export interface PromptTemplate {
  id: number;
  title: string;
  content: string;
  category: string | null;
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

export interface PromptTemplateListResponse {
  templates: PromptTemplate[];
  total: number;
  page: number;
  page_size: number;
}

export interface PromptRecommendationResponse {
  recommendations: string[];
}
