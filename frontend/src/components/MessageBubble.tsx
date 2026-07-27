import { useState } from 'react';
import type { ChatMessage } from '../types';
import { formatTime } from '../utils/time';
import './MessageBubble.css';

interface Props {
  message: ChatMessage;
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

function renderMarkdown(text: string): React.ReactNode {
  if (!text) return null;
  
  // Split by code blocks first
  const parts = text.split(/(```[\s\S]*?```)/g);
  
  return parts.map((part, i) => {
    if (part.startsWith('```') && part.endsWith('```')) {
      // Code block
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
    
    // Inline markdown processing
    const lines = part.split('\n');
    return lines.map((line, j) => {
      // Headers
      if (/^### /.test(line)) return <h3 key={`${i}-${j}`} className="md-h3">{line.slice(4)}</h3>;
      if (/^## /.test(line)) return <h2 key={`${i}-${j}`} className="md-h2">{line.slice(3)}</h2>;
      if (/^# /.test(line)) return <h1 key={`${i}-${j}`} className="md-h1">{line.slice(2)}</h1>;
      
      // Empty line
      if (!line.trim()) return <br key={`${i}-${j}`} />;
      
      // Bold + Italic + Inline code
      let formatted = line;
      // Inline code
      const inlineParts = formatted.split(/(`[^`]+`)/g);
      const elements = inlineParts.map((seg, k) => {
        if (seg.startsWith('`') && seg.endsWith('`')) {
          return <code key={k} className="inline-code">{seg.slice(1, -1)}</code>;
        }
        // Bold + Italic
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

export default function MessageBubble({ message }: Props) {
  return (
    <div className="message-group">
      <div className="message user-message">
        {message.image_url && (
          <div className="bubble-image user-image">
            <img src={message.image_url.startsWith('http') ? message.image_url : `/${message.image_url}`} alt="uploaded" loading="lazy" />
          </div>
        )}
        <div className="message-content">{message.question}</div>
        <div className="message-time">{formatTime(message.created_at)}</div>
      </div>
      <div className="message ai-message">
        <div className="message-avatar">AI</div>
        <div className="message-body">
          <div className="message-content">{renderMarkdown(message.answer || '')}</div>
          <div className="message-footer">
            <span className="message-model">{message.model_name}</span>
            <span className="message-time">{formatTime(message.created_at)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
