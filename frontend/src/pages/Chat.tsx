import { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import MessageBubble from '../components/MessageBubble';
import ChatInput from '../components/ChatInput';
import { chatApi } from '../api/chat';
import { modelsApi } from '../api/models';
import { promptsApi } from '../api/prompts';
import type { ChatMessage, ModelInfo, PromptTemplate } from '../types';
import './Chat.css';

export default function Chat() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [templates, setTemplates] = useState<PromptTemplate[]>([]);
  const [selectedModel, setSelectedModel] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [initLoading, setInitLoading] = useState(true);
  const [recommendations, setRecommendations] = useState<string[]>([]);
  const [editText, setEditText] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // 将连续相同问题的消息分组
  const messageGroups = useMemo(() => {
    const groups: { messages: ChatMessage[] }[] = [];
    for (const msg of messages) {
      const last = groups[groups.length - 1];
      if (last && last.messages[0].question === msg.question) {
        last.messages.push(msg);
      } else {
        groups.push({ messages: [msg] });
      }
    }
    return groups;
  }, [messages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // 加载模型列表和模板列表
  useEffect(() => {
    modelsApi.list().then((res) => {
      const list = res.data || [];
      setModels(list);
      if (list.length > 0) setSelectedModel(list[0].name);
    }).catch(() => {});
    promptsApi.list(1, 100).then((res) => {
      setTemplates(res.data.templates || []);
    }).catch(() => {});
  }, []);

  // 加载推荐问题（带上当前会话ID以获取上下文相关推荐）
  useEffect(() => {
    promptsApi.recommendations(conversationId || undefined).then((res) => {
      setRecommendations(res.data.recommendations || []);
    }).catch(() => {});
  }, [conversationId]);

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

    // 创建 AbortController 用于中断
    const controller = new AbortController();
    abortRef.current = controller;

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
        template_id: selectedTemplateId,
      }, controller.signal);
      // 用服务器返回的真实数据替换临时消息
      setMessages((prev) => [...prev.slice(0, -1), res.data]);
    } catch (err: any) {
      if (err?.code === 'ERR_CANCELED' || err?.message?.includes('abort') || err?.message?.includes('cancel')) {
        // 用户中断，移除临时消息
        setMessages((prev) => [...prev.slice(0, -1)]);
      } else {
        // 更新错误状态，显示具体错误信息
        const errMsg = err?.response?.data?.detail || '消息发送失败，请稍后重试';
        setMessages((prev) => [
          ...prev.slice(0, -1),
          { ...tempMsg, answer: errMsg },
        ]);
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  }, [conversationId, selectedModel, selectedTemplateId, navigate]);

  const handleAbort = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  // 删除单条消息
  const handleDeleteMessage = useCallback(async (messageId: number) => {
    try {
      await chatApi.deleteMessage(messageId);
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
    } catch { /* ignore */ }
  }, []);

  // 编辑（将问题填充到输入框）
  const handleEditMessage = useCallback((question: string) => {
    setEditText(question);
  }, []);

  const handleEditHandled = useCallback(() => {
    setEditText(null);
  }, []);

  // 回退（移除该问题及之后的所有消息）
  const handleRollback = useCallback((messageId: number) => {
    const idx = messages.findIndex((m) => m.id === messageId);
    if (idx === -1) return;
    setMessages((prev) => prev.slice(0, idx));
  }, [messages]);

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
                    <div key={i} className="rec-item" onClick={() => handleSend(r)}>{r}</div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="message-list">
            <div className="message-list-inner">
              {messageGroups.map((group, gi) => (
                <MessageBubble
                  key={group.messages[0].id + '-' + gi}
                  messages={group.messages}
                  onDelete={handleDeleteMessage}
                  onEdit={handleEditMessage}
                  onRollback={handleRollback}
                />
              ))}
              <div ref={messagesEndRef} />
            </div>
          </div>
        )}
        <ChatInput
          onSend={handleSend}
          onAbort={handleAbort}
          loading={loading}
          models={models}
          selectedModel={selectedModel}
          onModelChange={setSelectedModel}
          templates={templates}
          selectedTemplateId={selectedTemplateId}
          onTemplateChange={setSelectedTemplateId}
          editText={editText}
          onEditHandled={handleEditHandled}
        />
      </div>
    </div>
  );
}
