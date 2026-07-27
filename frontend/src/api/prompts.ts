import api from './index';
import type { PromptTemplate, PromptTemplateListResponse, PromptRecommendationResponse } from '../types';

export const promptsApi = {
  list: (page = 1, pageSize = 20, category?: string) => {
    let url = `/api/prompts/templates?page=${page}&page_size=${pageSize}`;
    if (category) url += `&category=${encodeURIComponent(category)}`;
    return api.get<PromptTemplateListResponse>(url);
  },
  create: (data: { title: string; content: string; category?: string }) =>
    api.post<PromptTemplate>('/api/prompts/templates', data),
  update: (templateId: number, data: { title?: string; content?: string; category?: string }) =>
    api.put<PromptTemplate>(`/api/prompts/templates/${templateId}`, data),
  delete: (templateId: number) => api.delete(`/api/prompts/templates/${templateId}`),
  recommendations: () => api.get<PromptRecommendationResponse>('/api/prompts/recommendations'),
};
