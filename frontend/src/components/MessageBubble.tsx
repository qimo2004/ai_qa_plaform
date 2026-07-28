import { useState } from 'react';
import type { ChatMessage } from '../types';
import { formatTime } from '../utils/time';
import './MessageBubble.css';

interface AnswerVersion {
  id: number;
  answer: string;
  model_name: string;
  created_at: string;
}

interface Props {
  messages: ChatMessage[];
  onDelete?: (messageId: number) => void;
  onEdit?: (question: string) => void;
  onRollback?: (messageId: number) => void;
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* ignore */ }
  };

  return (
    <pre className="code-block">
      <div className="code-block-header">
        <span className="code-lang">{lang || 'code'}</span>
        <button className={`code-copy-btn${copied ? ' copied' : ''}`} onClick={handleCopy}>
          {copied ? '已复制' : '复制'}
        </button>
      </div>
      <code>{code}</code>
    </pre>
  );
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function renderMarkdown(text: string): React.ReactNode {
  if (!text) return null;
  
  const parts = text.split(/(```[\s\S]*?```)/g);
  
  return parts.map((part, i) => {
    if (part.startsWith('```') && part.endsWith('```')) {
      const code = part.slice(3, -3);
      const firstLineEnd = code.indexOf('\n');
      let lang = '';
      let codeContent = code;
      if (firstLineEnd > 0) {
        lang = code.slice(0, firstLineEnd).trim();
        codeContent = code.slice(firstLineEnd + 1);
      }
      return <CodeBlock key={i} lang={lang} code={codeContent} />;
    }
    
    const lines = part.split('\n');
    return lines.map((line, j) => {
      if (/^### /.test(line)) return <h3 key={`${i}-${j}`} className="md-h3">{line.slice(4)}</h3>;
      if (/^## /.test(line)) return <h2 key={`${i}-${j}`} className="md-h2">{line.slice(3)}</h2>;
      if (/^# /.test(line)) return <h1 key={`${i}-${j}`} className="md-h1">{line.slice(2)}</h1>;
      if (!line.trim()) return <br key={`${i}-${j}`} />;
      
      // 先转义 HTML 字符，再应用 markdown 加粗/斜体标签
      const escaped = escapeHtml(line);
      const inlineParts = escaped.split(/(`[^`]+`)/g);
      const elements = inlineParts.map((seg, k) => {
        if (seg.startsWith('`') && seg.endsWith('`')) {
          return <code key={k} className="inline-code">{seg.slice(1, -1)}</code>;
        }
        let t: string = seg;
        t = t.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
        t = t.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
        t = t.replace(/\*(.+?)\*/g, '<em>$1</em>');
        return <span key={k} dangerouslySetInnerHTML={{ __html: t }} />;
      });
      
      return <p key={`${i}-${j}`} className="md-line">{elements}</p>;
    });
  });
}

export default function MessageBubble({ messages, onDelete, onEdit, onRollback }: Props) {
  const [activeVersionIdx, setActiveVersionIdx] = useState(messages.length - 1);
  const [showActions, setShowActions] = useState(false);

  const primaryMsg = messages[0];
  const versions: AnswerVersion[] = messages.map((m) => ({
    id: m.id,
    answer: m.answer || '',
    model_name: m.model_name,
    created_at: m.created_at,
  }));
  const activeVersion = versions[activeVersionIdx];

  return (
    <div className="message-group"
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
    >
      {/* 用户问题 */}
      <div className="message user-message">
        {primaryMsg.image_url && (
          <div className="bubble-image user-image">
            <img src={primaryMsg.image_url} alt="uploaded" loading="lazy" />
          </div>
        )}
        <div className="user-question-row">
          <div className="message-content">{primaryMsg.question}</div>
          {showActions && (
            <div className="message-actions">
              {onRollback && (
                <button className="msg-action-btn rollback-btn" onClick={() => onRollback(primaryMsg.id)} title="回退">↩</button>
              )}
              {onEdit && (
                <button className="msg-action-btn edit-btn" onClick={() => onEdit(primaryMsg.question)} title="编辑">✎</button>
              )}
              {onDelete && (
                <button className="msg-action-btn delete-btn" onClick={() => onDelete(primaryMsg.id)} title="删除">✕</button>
              )}
            </div>
          )}
        </div>
        <div className="message-time">{formatTime(primaryMsg.created_at)}</div>
      </div>

      {/* AI 回答 */}
      <div className="message ai-message">
        <div className="message-avatar">AI</div>
        <div className="message-body">
          {/* 版本分页 */}
          {versions.length > 1 && (
            <div className="version-tabs">
              {versions.map((v, i) => (
                <button
                  key={v.id}
                  className={`version-tab ${i === activeVersionIdx ? 'active' : ''}`}
                  onClick={() => setActiveVersionIdx(i)}
                >答{i + 1}</button>
              ))}
            </div>
          )}
          <div className="message-content">{renderMarkdown(activeVersion.answer)}</div>
          <div className="message-footer">
            <span className="message-model">{activeVersion.model_name}</span>
            <span className="message-time">{formatTime(activeVersion.created_at)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
