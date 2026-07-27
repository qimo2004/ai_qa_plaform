import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { historyApi } from '../api/history';
import type { Conversation } from '../types';
import { formatTime } from '../utils/time';
import './History.css';

export default function History() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const pageSize = 20;
  const navigate = useNavigate();

  const loadData = async (p: number) => {
    setLoading(true);
    try {
      const res = await historyApi.getConversations(p, pageSize);
      setConversations(res.data.conversations || []);
      setTotal(res.data.total || 0);
      setPage(p);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  };

  useEffect(() => { loadData(1); }, []);

  const handleDelete = async (convId: string) => {
    if (!confirm('确定要删除此会话吗？')) return;
    try {
      await historyApi.deleteConversation(convId);
      loadData(page);
    } catch { /* ignore */ }
  };

  const handleBatchDelete = async () => {
    if (selected.size === 0) return;
    if (!confirm(`确定要删除选中的 ${selected.size} 个会话吗？`)) return;
    try {
      await historyApi.batchDeleteConversations(Array.from(selected));
    } catch {
      // 逐个删除作为回退
      for (const id of selected) {
        try { await historyApi.deleteConversation(id); } catch { /* ignore */ }
      }
    }
    setSelected(new Set());
    loadData(1);
  };

  const toggleSelect = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const toggleAll = () => {
    if (selected.size === conversations.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(conversations.map((c) => c.conversation_id)));
    }
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="page-header-left">
          <h1>历史记录</h1>
          <span className="page-count">共 {total} 条</span>
        </div>
        <div className="page-header-right">
          {selected.size > 0 && (
            <button className="batch-delete-btn" onClick={handleBatchDelete}>
              删除选中 ({selected.size})
            </button>
          )}
        </div>
      </div>
      <div className="history-content">
        {loading ? (
          <div className="page-loading">加载中...</div>
        ) : conversations.length === 0 ? (
          <div className="page-empty">暂无历史记录</div>
        ) : (
          <>
            <div className="history-list">
              <div className="history-list-header">
                <label className="checkbox-label">
                  <input type="checkbox" checked={selected.size === conversations.length && conversations.length > 0} onChange={toggleAll} />
                </label>
                <span className="col-question">问题</span>
                <span className="col-model">模型</span>
                <span className="col-time">时间</span>
                <span className="col-action">操作</span>
              </div>
              {conversations.map((conv) => (
                <div
                  key={conv.conversation_id}
                  className={`history-item ${selected.has(conv.conversation_id) ? 'selected' : ''}`}
                >
                  <label className="checkbox-label" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selected.has(conv.conversation_id)}
                      onChange={() => toggleSelect(conv.conversation_id)}
                    />
                  </label>
                  <span className="col-question" onClick={() => navigate(`/chat/${conv.conversation_id}`)}>
                    {conv.question || '新会话'}
                  </span>
                  <span className="col-model">{conv.model_name}</span>
                  <span className="col-time">{formatTime(conv.created_at)}</span>
                  <span className="col-action">
                    <button className="action-btn" onClick={() => navigate(`/chat/${conv.conversation_id}`)}>查看</button>
                    <button className="action-btn delete" onClick={() => handleDelete(conv.conversation_id)}>删除</button>
                  </span>
                </div>
              ))}
            </div>
            {totalPages > 1 && (
              <div className="pagination">
                <button disabled={page <= 1} onClick={() => loadData(page - 1)}>上一页</button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <button key={p} className={p === page ? 'active' : ''} onClick={() => loadData(p)}>{p}</button>
                ))}
                <button disabled={page >= totalPages} onClick={() => loadData(page + 1)}>下一页</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
