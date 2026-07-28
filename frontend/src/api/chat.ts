import api from './index';
import type { ChatMessage, SendMessageRequest } from '../types';

export const chatApi = {
  createConversation: () => api.post<{ conversation_id: string }>('/api/chat/conversations'),
  sendMessage: (conversationId: string, data: SendMessageRequest, signal?: AbortSignal) =>
    api.post<ChatMessage>(`/api/chat/conversations/${conversationId}/messages`, data, { signal }),
  getMessages: (conversationId: string) =>
    api.get<ChatMessage[]>(`/api/chat/conversations/${conversationId}/messages`),
  deleteMessage: (messageId: number) => api.delete(`/api/chat/messages/${messageId}`),
};
