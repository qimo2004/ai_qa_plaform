import api from './index';
import type { ModelInfo } from '../types';

export const modelsApi = {
  list: () => api.get<ModelInfo[]>('/api/models'),
};
