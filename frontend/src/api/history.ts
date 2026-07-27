import api from './index';
import type { ConversationListResponse } from '../types';

export const historyApi = {
  getConversations: (page = 1, pageSize = 20) =>
    api.get<ConversationListResponse>(`/api/chat/conversations?page=${page}&page_size=${pageSize}`),
  deleteConversation: (conversationId: string) =>
    api.delete(`/api/chat/conversations/${conversationId}`),
  batchDeleteConversations: (conversationIds: string[]) =>
    api.delete<{ message: string; deleted_count: number }>('/api/chat/conversations/batch', {
      data: { conversation_ids: conversationIds }
    }),
  updateConversation: (conversationId: string, data: { title?: string }) =>
    api.put(`/api/chat/conversations/${conversationId}`, data),
  getMessage: (messageId: number) =>
    api.get(`/api/chat/messages/${messageId}`),
  deleteMessage: (messageId: number) =>
    api.delete(`/api/chat/messages/${messageId}`),
};
