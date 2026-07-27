import { useState, useRef, KeyboardEvent, ChangeEvent } from 'react';
import { filesApi } from '../api/files';
import type { ModelInfo } from '../types';
import './ChatInput.css';

interface ChatInputProps {
  onSend: (question: string, imageUrl?: string) => void;
  loading: boolean;
  models: ModelInfo[];
  selectedModel: string;
  onModelChange: (model: string) => void;
}

export default function ChatInput({ onSend, loading, models, selectedModel, onModelChange }: ChatInputProps) {
  const [text, setText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [serverImagePath, setServerImagePath] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSend = () => {
    const q = text.trim();
    if (!q || loading || uploading) return;
    setText('');
    const imgUrl = serverImagePath || undefined;
    setServerImagePath(null);
    setImagePreview(null);
    onSend(q, imgUrl);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 本地预览
    const reader = new FileReader();
    reader.onload = (ev) => setImagePreview(ev.target?.result as string);
    reader.readAsDataURL(file);

    // 上传到服务器
    setUploading(true);
    try {
      const res = await filesApi.upload(file);
      // 服务器返回 file_path，构造可访问的URL
      const filePath = res.data.file_path;
      // 使用 /uploads/ 前缀（通过 Vite proxy 代理到后端 8000 端口）
      const filename = filePath.replace(/\\/g, '/').split('/').pop();
      setServerImagePath(`/uploads/${filename}`);
    } catch {
      setImagePreview(null);
      alert('图片上传失败，请重试');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const removeImage = () => {
    setServerImagePath(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const autoResize = () => {
    const el = textareaRef.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = Math.min(el.scrollHeight, 120) + 'px';
    }
  };

  return (
    <div className="chat-input-container">
      <div className="input-wrapper">
        <div className="input-tools">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            accept="image/jpeg,image/png,image/webp,image/gif"
            style={{ display: 'none' }}
          />
          <button
            className="file-btn"
            onClick={() => fileInputRef.current?.click()}
            disabled={loading || uploading}
            title="上传图片"
          >+</button>
          <select className="compact-model-select" value={selectedModel} onChange={(e) => onModelChange(e.target.value)}>
            {models.map((m) => (
              <option key={m.name} value={m.name} disabled={!m.enabled}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        <div className="input-row">
          {imagePreview && (
            <div className="image-preview">
              <img src={imagePreview} alt="preview" />
              <button className="image-remove-btn" onClick={removeImage}>✕</button>
            </div>
          )}
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => { setText(e.target.value); autoResize(); }}
            onKeyDown={handleKeyDown}
            placeholder="输入您的问题... (Enter 发送, Shift+Enter 换行)"
            rows={1}
            disabled={loading || uploading}
          />
          <button className="send-btn" onClick={handleSend} disabled={!text.trim() || loading || uploading}>
            {loading || uploading ? '...' : '发送'}
          </button>
        </div>
      </div>
    </div>
  );
}
