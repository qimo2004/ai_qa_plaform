import api from './index';
import type { FileInfo } from '../types';

export const filesApi = {
  upload: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post<FileInfo>('/api/files/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
    });
  },
  getInfo: (fileId: number) => api.get<FileInfo>(`/api/files/${fileId}`),
  delete: (fileId: number) => api.delete(`/api/files/${fileId}`),
};
