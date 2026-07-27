import api from './index';

export interface LogEntry {
  id: number;
  model_name: string;
  status: string;
  latency_ms: number;
  error_message: string | null;
  created_at: string;
}

export interface LogListResponse {
  logs: LogEntry[];
  total: number;
  page: number;
  page_size: number;
}

export const logsApi = {
  list: (page = 1, pageSize = 20) =>
    api.get<LogListResponse>(`/api/logs?page=${page}&page_size=${pageSize}`),
};
