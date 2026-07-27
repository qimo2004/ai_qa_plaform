import { useEffect, useState } from 'react';
import { promptsApi } from '../api/prompts';
import type { PromptTemplate } from '../types';
import './Prompts.css';

export default function Prompts() {
  const [templates, setTemplates] = useState<PromptTemplate[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [recommendations, setRecommendations] = useState<string[]>([]);
  const [showRecs, setShowRecs] = useState(false);
  const pageSize = 12;

  const loadTemplates = () => {
    setLoading(true);
    promptsApi.list(page, pageSize)
      .then((res) => {
        setTemplates(res.data.templates || []);
        setTotal(res.data.total || 0);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  const loadRecommendations = () => {
    promptsApi.recommendations()
      .then((res) => setRecommendations(res.data.recommendations || []))
      .catch(() => {});
  };

  useEffect(() => { loadTemplates(); }, [page]);
  useEffect(() => { loadRecommendations(); }, []);

  const resetForm = () => {
    setFormTitle('');
    setFormContent('');
    setFormCategory('');
    setEditingId(null);
    setShowForm(false);
  };

  const handleCreate = async () => {
    if (!formTitle.trim() || !formContent.trim()) return;
    try {
      await promptsApi.create({ title: formTitle, content: formContent, category: formCategory || undefined });
      resetForm();
      loadTemplates();
    } catch { /* ignore */ }
  };

  const handleUpdate = async () => {
    if (!editingId || !formTitle.trim() || !formContent.trim()) return;
    try {
      await promptsApi.update(editingId, { title: formTitle, content: formContent, category: formCategory || undefined });
      resetForm();
      loadTemplates();
    } catch { /* ignore */ }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('确定要删除此模板吗？')) return;
    try {
      await promptsApi.delete(id);
      loadTemplates();
    } catch { /* ignore */ }
  };

  const startEdit = (tpl: PromptTemplate) => {
    setEditingId(tpl.id);
    setFormTitle(tpl.title);
    setFormContent(tpl.content);
    setFormCategory(tpl.category || '');
    setShowForm(true);
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="prompts-page">
      <div className="prompts-header">
        <h1>Prompt 模板</h1>
        <div className="prompts-header-actions">
          <button className="prompts-btn-rec" onClick={() => setShowRecs(!showRecs)}>
            {showRecs ? '隐藏推荐' : '推荐问题'}
          </button>
          <button className="prompts-btn-add" onClick={() => { resetForm(); setShowForm(true); }}>
            + 新建模板
          </button>
        </div>
      </div>

      {showRecs && recommendations.length > 0 && (
        <div className="prompts-recs">
          <h3>推荐问题</h3>
          <div className="rec-list">
            {recommendations.map((r, i) => (
              <div key={i} className="rec-item">{r}</div>
            ))}
          </div>
        </div>
      )}

      {showForm && (
        <div className="prompts-form">
          <h3>{editingId ? '编辑模板' : '新建模板'}</h3>
          <input
            className="prompts-input"
            placeholder="模板标题"
            value={formTitle}
            onChange={(e) => setFormTitle(e.target.value)}
          />
          <textarea
            className="prompts-textarea"
            placeholder="模板内容"
            rows={4}
            value={formContent}
            onChange={(e) => setFormContent(e.target.value)}
          />
          <input
            className="prompts-input"
            placeholder="分类（可选）"
            value={formCategory}
            onChange={(e) => setFormCategory(e.target.value)}
          />
          <div className="prompts-form-actions">
            <button className="prompts-btn-save" onClick={editingId ? handleUpdate : handleCreate} disabled={!formTitle.trim() || !formContent.trim()}>
              {editingId ? '保存' : '创建'}
            </button>
            <button className="prompts-btn-cancel" onClick={resetForm}>取消</button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="prompts-loading">加载中...</div>
      ) : templates.length === 0 ? (
        <div className="prompts-empty">暂无模板，点击上方按钮创建</div>
      ) : (
        <div className="prompts-grid">
          {templates.map((tpl) => (
            <div key={tpl.id} className="prompt-card">
              <div className="prompt-card-header">
                <span className="prompt-card-title">{tpl.title}</span>
                {tpl.is_public && <span className="prompt-card-badge">公共</span>}
              </div>
              {tpl.category && <span className="prompt-card-category">{tpl.category}</span>}
              <p className="prompt-card-content">{tpl.content}</p>
              <div className="prompt-card-actions">
                {!tpl.is_public && (
                  <>
                    <button className="prompt-card-edit" onClick={() => startEdit(tpl)}>编辑</button>
                    <button className="prompt-card-delete" onClick={() => handleDelete(tpl.id)}>删除</button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="prompts-pagination">
          <button disabled={page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}>上一页</button>
          <span>{page} / {totalPages}</span>
          <button disabled={page >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>下一页</button>
        </div>
      )}
    </div>
  );
}
