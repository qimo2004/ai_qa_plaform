import api from './index';
import type { LoginRequest, LoginResponse, RegisterRequest, UserInfo } from '../types';

export const authApi = {
  login: (data: LoginRequest) => api.post<LoginResponse>('/api/auth/login', data),
  register: (data: RegisterRequest) => api.post<UserInfo>('/api/auth/register', data),
  me: () => api.get<UserInfo>('/api/auth/me'),
  refresh: () => api.post<{ access_token: string; token_type: string; expires_in: number; message: string }>('/api/auth/refresh'),
  logout: () => api.post<{ message: string }>('/api/auth/logout'),
};
