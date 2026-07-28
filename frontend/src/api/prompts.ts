import api from './index';
import type { PromptTemplate, PromptTemplateListResponse, PromptRecommendationResponse } from '../types';

export const promptsApi = {
  list: (page = 1, pageSize = 20) =>
    api.get<PromptTemplateListResponse>(`/api/prompts/templates?page=${page}&page_size=${pageSize}`),
  create: (data: { title: string; content: string }) =>
    api.post<PromptTemplate>('/api/prompts/templates', data),
  update: (templateId: number, data: { title?: string; content?: string }) =>
    api.put<PromptTemplate>(`/api/prompts/templates/${templateId}`, data),
  delete: (templateId: number) => api.delete(`/api/prompts/templates/${templateId}`),
  recommendations: (conversationId?: string) => {
    let url = '/api/prompts/recommendations';
    if (conversationId) url += `?conversation_id=${conversationId}`;
    return api.get<PromptRecommendationResponse>(url);
  },
};
