import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { historyApi } from '../api/history';
import { chatApi } from '../api/chat';
import type { Conversation } from '../types';
import { formatTime } from '../utils/time';
import './Sidebar.css';

export default function Sidebar() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const { conversationId } = useParams();
  const navigate = useNavigate();

  const loadConversations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await historyApi.getConversations(1, 50);
      setConversations(res.data.conversations || []);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, []);

  // conversationId 变化时重新加载会话列表
  useEffect(() => { loadConversations(); }, [conversationId, loadConversations]);

  const handleNewChat = async () => {
    try {
      const res = await chatApi.createConversation();
      navigate(`/chat/${res.data.conversation_id}`);
    } catch { /* ignore */ }
  };

  const handleDelete = async (e: React.MouseEvent, convId: string) => {
    e.stopPropagation();
    if (!confirm('确定要删除此会话吗？')) return;
    try {
      await historyApi.deleteConversation(convId);
      setConversations((prev) => prev.filter((c) => c.conversation_id !== convId));
      if (conversationId === convId) navigate('/chat');
    } catch { /* ignore */ }
  };

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-header-top">
          <div className="sidebar-logo">
            <div className="sidebar-logo-icon">AI</div>
            <span className="sidebar-logo-text">AI 问答</span>
          </div>
        </div>
        <button className="new-chat-btn" onClick={handleNewChat}>+ 新会话</button>
      </div>
      <div className="sidebar-list">
        {loading ? (
          <div className="sidebar-loading">加载中...</div>
        ) : conversations.length === 0 ? (
          <div className="sidebar-empty">暂无会话，开始新对话吧</div>
        ) : (
          conversations.map((conv) => (
            <div
              key={conv.conversation_id}
              className={`sidebar-item ${conversationId === conv.conversation_id ? 'active' : ''}`}
              onClick={() => navigate(`/chat/${conv.conversation_id}`)}
            >
              <div className="sidebar-item-content">
                <div className="sidebar-item-title">{conv.question || '新会话'}</div>
                <div className="sidebar-item-meta">
                  {conv.model_name && <span className="model-badge">{conv.model_name}</span>}
                  <span>{formatTime(conv.created_at)}</span>
                </div>
              </div>
              <button className="delete-btn" onClick={(e) => handleDelete(e, conv.conversation_id)}>×</button>
            </div>
          ))
        )}
      </div>
      <div className="sidebar-footer">
        <div className="sidebar-nav-links">
          <a href="/history" className="sidebar-nav-link">历史记录</a>
          <a href="/prompts" className="sidebar-nav-link">Prompt 模板</a>
          <a href="/logs" className="sidebar-nav-link">API 日志</a>
          <a href="/models" className="sidebar-nav-link">模型管理</a>
        </div>
      </div>
    </div>
  );
}
