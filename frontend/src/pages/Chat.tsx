import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import MessageBubble from '../components/MessageBubble';
import ChatInput from '../components/ChatInput';
import { chatApi } from '../api/chat';
import { modelsApi } from '../api/models';
import { promptsApi } from '../api/prompts';
import type { ChatMessage, ModelInfo } from '../types';
import './Chat.css';

export default function Chat() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [selectedModel, setSelectedModel] = useState('');
  const [loading, setLoading] = useState(false);
  const [initLoading, setInitLoading] = useState(true);
  const [recommendations, setRecommendations] = useState<string[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // 加载模型列表
  useEffect(() => {
    modelsApi.list().then((res) => {
      const list = res.data || [];
      setModels(list);
      if (list.length > 0) setSelectedModel(list[0].name);
    }).catch(() => {});
    // 加载推荐问题
    promptsApi.recommendations().then((res) => {
      setRecommendations(res.data.recommendations || []);
    }).catch(() => {});
  }, []);

  // 加载消息
  useEffect(() => {
    if (!conversationId) {
      setMessages([]);
      setInitLoading(false);
      return;
    }
    setInitLoading(true);
    chatApi.getMessages(conversationId)
      .then((res) => {
        // 过滤掉占位记录（question为空字符串的占位数据）
        const msgs = (res.data || []).filter((m: ChatMessage) => m.question !== "");
        setMessages(msgs);
      })
      .catch(() => {})
      .finally(() => setInitLoading(false));
  }, [conversationId]);

  // 如果没有会话ID，自动创建新会话
  useEffect(() => {
    if (!conversationId && !window.location.pathname.includes('/chat/')) {
      // 空状态，等待用户点击"新会话"
    }
  }, [conversationId]);

  const handleSend = useCallback(async (question: string, imageUrl?: string) => {
    let convId = conversationId;
    // 如果没有会话ID，先创建
    if (!convId) {
      try {
        const res = await chatApi.createConversation();
        convId = res.data.conversation_id;
        navigate(`/chat/${convId}`, { replace: true });
      } catch {
        return;
      }
    }

    setLoading(true);
    // 立即添加用户消息到界面
    const tempMsg: ChatMessage = {
      id: Date.now(),
      conversation_id: convId,
      model_name: selectedModel,
      question,
      answer: null,
      image_url: imageUrl || null,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempMsg]);

    try {
      const res = await chatApi.sendMessage(convId, {
        question,
        model_name: selectedModel,
        image_url: imageUrl || undefined,
      });
      // 用服务器返回的真实数据替换临时消息
      setMessages((prev) => [...prev.slice(0, -1), res.data]);
    } catch (err: any) {
      // 更新错误状态
      setMessages((prev) => [
        ...prev.slice(0, -1),
        { ...tempMsg, answer: '消息发送失败，请稍后重试' },
      ]);
    } finally {
      setLoading(false);
    }
  }, [conversationId, selectedModel, navigate]);

  return (
    <div className="chat-layout">
      <Sidebar />
      <div className="chat-main">
        {initLoading ? (
          <div className="chat-loading">加载中...</div>
        ) : messages.length === 0 ? (
          <div className="chat-empty">
            <div className="empty-icon">AI</div>
            <h2>开始新的对话</h2>
            <p>选择一个模型，输入您的问题开始智能问答</p>
            {recommendations.length > 0 && (
              <div className="recommendations">
                <p className="rec-title">推荐问题</p>
                <div className="rec-list">
                  {recommendations.map((r, i) => (
                    <div key={i} className="rec-item" onClick={() => handleSend(r)}>
                      <span className="rec-item-text">{r}</span>
                      <span className="rec-item-arrow">→</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="message-list">
            <div className="message-list-inner">
              {messages.map((msg) => (
                <MessageBubble key={msg.id} message={msg} />
              ))}
              <div ref={messagesEndRef} />
            </div>
          </div>
        )}
        <ChatInput
          onSend={handleSend}
          loading={loading}
          models={models}
          selectedModel={selectedModel}
          onModelChange={setSelectedModel}
        />
      </div>
    </div>
  );
}
