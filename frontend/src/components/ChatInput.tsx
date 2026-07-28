import { useState, useRef, useEffect, KeyboardEvent, ChangeEvent } from 'react';
import { filesApi } from '../api/files';
import type { ModelInfo, PromptTemplate } from '../types';
import './ChatInput.css';

interface ChatInputProps {
  onSend: (question: string, imageUrl?: string) => void;
  onAbort?: () => void;
  loading: boolean;
  models: ModelInfo[];
  selectedModel: string;
  onModelChange: (model: string) => void;
  templates?: PromptTemplate[];
  selectedTemplateId?: number;
  onTemplateChange?: (id: number | undefined) => void;
  editText?: string | null;
  onEditHandled?: () => void;
}

export default function ChatInput({ onSend, onAbort, loading, models, selectedModel, onModelChange, templates, selectedTemplateId, onTemplateChange, editText, onEditHandled }: ChatInputProps) {
  const [text, setText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [serverImagePath, setServerImagePath] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [showTemplateMenu, setShowTemplateMenu] = useState(false);
  const [showModelMenu, setShowModelMenu] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const templateBtnRef = useRef<HTMLButtonElement>(null);

  // 当外部传入编辑文本时，填充到输入框
  useEffect(() => {
    if (editText) {
      setText(editText);
      onEditHandled?.();
      // 聚焦到输入框
      setTimeout(() => textareaRef.current?.focus(), 50);
    }
  }, [editText, onEditHandled]);

  // 点击外部关闭下拉菜单
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.model-picker') && !target.closest('.template-picker')) {
        setShowModelMenu(false);
        setShowTemplateMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleSend = () => {
    const q = text.trim();
    if (!q || loading || uploading) return;
    setText('');
    const imgUrl = serverImagePath || undefined;
    setServerImagePath(null);
    setImagePreview(null);
    onSend(q, imgUrl);
  };

  const handleAbort = () => {
    onAbort?.();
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
      const filePath = res.data.file_path;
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

  const selectedTemplateName = templates?.find(t => t.id === selectedTemplateId)?.title;

  return (
    <div className="chat-input-container">
      <div className="input-wrapper">
        <div className="input-tools">
          <div className="input-tools-inner" style={{ position: 'relative' }}>
            {imagePreview && (
              <div className="image-preview">
                <img src={imagePreview} alt="preview" />
                <button className="image-remove-btn" onClick={removeImage}>✕</button>
              </div>
            )}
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
          </div>
          <div className="model-picker">
            <button
              className="model-btn"
              onClick={() => setShowModelMenu(!showModelMenu)}
              title={selectedModel}
            >
              {selectedModel ? selectedModel.split('/').pop() || selectedModel : '选择模型'}
            </button>
            {showModelMenu && (
              <div className="model-dropdown">
                {models.map((m) => (
                  <div
                    key={m.name}
                    className={`model-option ${!m.enabled ? 'disabled' : ''} ${selectedModel === m.name ? 'selected' : ''}`}
                    onClick={() => { if (m.enabled) { onModelChange(m.name); setShowModelMenu(false); } }}
                  >
                    <span className="model-option-name">{m.name}</span>
                    <span className="model-option-provider">{m.provider}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          {templates && templates.length > 0 && (
            <div className="template-picker">
              <button
                ref={templateBtnRef}
                className={`template-btn ${selectedTemplateId ? 'active' : ''}`}
                onClick={() => setShowTemplateMenu(!showTemplateMenu)}
                title={selectedTemplateName ? `模板: ${selectedTemplateName}` : '选择模板'}
              >
                {selectedTemplateName || '@'}
              </button>
              {showTemplateMenu && (
                <div className="template-dropdown">
                  <div
                    className={`template-option ${!selectedTemplateId ? 'selected' : ''}`}
                    onClick={() => { onTemplateChange?.(undefined); setShowTemplateMenu(false); }}
                  >无模板</div>
                  {templates.map((t) => (
                    <div
                      key={t.id}
                      className={`template-option ${selectedTemplateId === t.id ? 'selected' : ''}`}
                      onClick={() => { onTemplateChange?.(t.id); setShowTemplateMenu(false); }}
                    >{t.title}</div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
        <div className="input-row">
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => { setText(e.target.value); autoResize(); }}
            onKeyDown={handleKeyDown}
            placeholder="输入您的问题... (Enter 发送, Shift+Enter 换行)"
            rows={1}
            disabled={loading || uploading}
          />
          <button
            className={`send-btn ${loading ? 'abort-btn' : ''}`}
            onClick={loading ? handleAbort : handleSend}
            disabled={(!text.trim() && !loading) || uploading}
          >
            {loading ? '中断' : '发送'}
          </button>
        </div>
      </div>
    </div>
  );
}
