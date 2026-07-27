import { useEffect, useState } from 'react';
import { modelsApi } from '../api/models';
import type { ModelInfo } from '../types';
import './History.css';

export default function Models() {
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    modelsApi.list()
      .then((res) => setModels(res.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="page-header-left">
          <h1>可用模型</h1>
          <span className="page-count">共 {models.length} 个</span>
        </div>
      </div>
      {loading ? (
        <div className="page-loading">加载中...</div>
      ) : (
        <div className="models-grid">
          {models.map((m) => (
            <div key={m.name} className="model-card">
              <div className="model-card-header">
                <span className="model-card-name">{m.name}</span>
                <span className={`model-status ${m.enabled ? 'enabled' : 'disabled'}`}>
                  {m.enabled ? '启用' : '停用'}
                </span>
              </div>
              <div className="model-card-provider">{m.provider}</div>
              <div className="model-card-desc">{m.description}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
