import { useEffect, useState } from 'react';
import { logsApi, LogEntry } from '../api/logs';
import './Logs.css';

export default function Logs() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const pageSize = 20;

  useEffect(() => {
    setLoading(true);
    logsApi.list(page, pageSize)
      .then((res) => {
        setLogs(res.data.logs || []);
        setTotal(res.data.total || 0);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [page]);

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="logs-page">
      <div className="logs-header">
        <h1>API 调用日志</h1>
        <span className="logs-total">共 {total} 条</span>
      </div>
      {loading ? (
        <div className="logs-loading">加载中...</div>
      ) : logs.length === 0 ? (
        <div className="logs-empty">暂无日志记录</div>
      ) : (
        <>
          <div className="logs-table-wrapper">
            <table className="logs-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>模型名称</th>
                  <th>状态</th>
                  <th>延迟 (ms)</th>
                  <th>错误信息</th>
                  <th>时间</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td>{log.id}</td>
                    <td><span className="log-model">{log.model_name}</span></td>
                    <td>
                      <span className={`log-status ${log.status === 'success' ? 'success' : 'failed'}`}>
                        {log.status === 'success' ? '成功' : '失败'}
                      </span>
                    </td>
                    <td>{log.latency_ms}</td>
                    <td className="log-error">{log.error_message || '-'}</td>
                    <td className="log-time">{log.created_at ? new Date(log.created_at).toLocaleString('zh-CN') : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="logs-pagination">
              <button disabled={page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}>上一页</button>
              <span className="page-info">{page} / {totalPages}</span>
              <button disabled={page >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>下一页</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
