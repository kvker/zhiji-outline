import React, { useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { OutlineNode, TemplateCategory, TemplateItem } from '../types';
import { BUILTIN_TEMPLATES, TEMPLATE_CATEGORIES } from '../data/templates';

interface TemplateGalleryModalProps {
  customTemplates: TemplateItem[];
  targetFolderName?: string | null;
  onUseTemplate: (tpl: TemplateItem) => void;
  onDeleteCustomTemplate: (id: string) => void;
  onSaveCurrentAsTemplate: () => void;
  onClose: () => void;
}

const MiniOutlinePreview: React.FC<{ nodes: OutlineNode[]; depth?: number }> = ({
  nodes,
  depth = 0,
}) => (
  <ul className="tpl-mini-list" style={{ paddingLeft: depth === 0 ? 0 : 12 }}>
    {nodes.slice(0, depth === 0 ? 4 : 3).map((node) => (
      <li key={node.id} className="tpl-mini-item">
        <div className="tpl-mini-row">
          <span className="tpl-mini-dot">•</span>
          {node.icon && <span className="tpl-mini-emoji">{node.icon}</span>}
          <span
            className="tpl-mini-text"
            dangerouslySetInnerHTML={{ __html: node.html || '未命名主题' }}
          />
        </div>
        {node.note && <div className="tpl-mini-note">{node.note}</div>}
        {node.children.length > 0 && depth < 2 && (
          <MiniOutlinePreview nodes={node.children} depth={depth + 1} />
        )}
      </li>
    ))}
  </ul>
);

export const TemplateGalleryModal: React.FC<TemplateGalleryModalProps> = ({
  customTemplates,
  targetFolderName,
  onUseTemplate,
  onDeleteCustomTemplate,
  onSaveCurrentAsTemplate,
  onClose,
}) => {
  const [tab, setTab] = useState<'library' | 'mine'>('library');
  const [category, setCategory] = useState<TemplateCategory>('推荐模板');

  const visibleTemplates = useMemo(() => {
    if (tab === 'mine') return customTemplates;
    return BUILTIN_TEMPLATES.filter((t) => t.categories.includes(category));
  }, [tab, category, customTemplates]);

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="tpl-modal" data-testid="template-gallery-modal" role="dialog" aria-modal="true" aria-label="模板库">
        {/* Top Centered Tabs Header */}
        <div className="tpl-modal-header">
          <div className="tpl-modal-tabs">
            <button
              type="button"
              className={`tpl-tab ${tab === 'library' ? 'active' : ''}`}
              data-testid="tpl-tab-library"
              onClick={() => setTab('library')}
            >
              枝记模板库
            </button>
            <button
              type="button"
              className={`tpl-tab ${tab === 'mine' ? 'active' : ''}`}
              data-testid="tpl-tab-mine"
              onClick={() => setTab('mine')}
            >
              我的模板{customTemplates.length > 0 ? ` (${customTemplates.length})` : ''}
            </button>
          </div>

          <button
            type="button"
            className="icon-btn"
            style={{ position: 'absolute', right: 16 }}
            aria-label="关闭模板库"
            data-testid="tpl-close-btn"
            onClick={onClose}
          >
            <X size={19} strokeWidth={1.7} />
          </button>
        </div>

        <div className="tpl-modal-body">
          {/* Left Category Rail (only in library tab) */}
          {tab === 'library' && (
            <aside className="tpl-cat-rail" aria-label="模板分类">
              {TEMPLATE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`tpl-cat-btn ${category === cat ? 'active' : ''}`}
                  data-testid={`tpl-cat-${cat}`}
                  onClick={() => setCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </aside>
          )}

          {/* Right Gallery Grid */}
          <div className="tpl-gallery-pane">
            <div className="tpl-gallery-heading-row">
              <h2 className="tpl-gallery-heading">
                {tab === 'library' ? category : '我的模板'}
              </h2>
              {targetFolderName && (
                <span className="tpl-target-hint">将创建在「{targetFolderName}」中</span>
              )}
              {tab === 'mine' && (
                <button
                  type="button"
                  className="btn-primary"
                  style={{ marginLeft: 'auto', height: 30, fontSize: 12.5, padding: '0 12px' }}
                  onClick={onSaveCurrentAsTemplate}
                >
                  <Plus size={14} />
                  <span>将当前文档存为模板</span>
                </button>
              )}
            </div>

            {visibleTemplates.length === 0 ? (
              <div className="tpl-empty">
                <p style={{ margin: '0 0 12px', color: 'var(--text-secondary)' }}>
                  还没有保存个人模板
                </p>
                <p style={{ margin: '0 0 16px', fontSize: 12.5, color: 'var(--text-muted)' }}>
                  可以把当前文档结构一键保存为模板，方便日后重复套用
                </p>
                <button type="button" className="btn-primary" onClick={onSaveCurrentAsTemplate}>
                  <Plus size={15} />
                  <span>把当前文档保存为模板</span>
                </button>
              </div>
            ) : (
              <div className="tpl-grid">
                {visibleTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="tpl-card"
                    data-testid="tpl-card"
                    data-tpl-id={tpl.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onUseTemplate(tpl)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') onUseTemplate(tpl);
                    }}
                  >
                    <div className="tpl-card-preview">
                      {tpl.badge && <span className="tpl-card-badge">{tpl.badge}</span>}
                      <MiniOutlinePreview nodes={tpl.nodes} />
                      <div className="tpl-card-fade" />
                      <div className="tpl-card-hover-cta">
                        <span className="btn-primary" style={{ height: 30, fontSize: 12.5, padding: '0 14px' }}>
                          使用此模板
                        </span>
                      </div>
                    </div>

                    <div className="tpl-card-foot">
                      <div className="tpl-card-title" title={tpl.title}>
                        {tpl.title}
                      </div>
                      <div className="tpl-card-meta">
                        {tpl.isCustom ? (
                          <>
                            <span>自定义模板</span>
                            <button
                              type="button"
                              className="icon-btn sm"
                              title="删除此模板"
                              style={{ color: '#e53935' }}
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteCustomTemplate(tpl.id);
                              }}
                            >
                              <Trash2 size={13} />
                            </button>
                          </>
                        ) : (
                          <span>{tpl.nodes.length} 个一级主题</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
