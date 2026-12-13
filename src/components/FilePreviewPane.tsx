import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Columns2,
  Copy,
  Download,
  FileCode2,
  FileText,
  ListTree,
  Minus,
  MoreHorizontal,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { DocAttachment } from '../types';
import { renderMarkdownDocument } from '../utils/markdown';
import { triggerDownload } from '../utils/exportImport';

interface FilePreviewPaneProps {
  attachments: DocAttachment[];
  activeAttachmentId: string;
  widthPercent: number;
  onSelectAttachment: (id: string) => void;
  onUploadClick: () => void;
  onUpdateAttachmentContent: (id: string, content: string) => void;
  onDeleteAttachment: (id: string) => void;
  onToggleWide: () => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const FilePreviewPane: React.FC<FilePreviewPaneProps> = ({
  attachments,
  activeAttachmentId,
  widthPercent,
  onSelectAttachment,
  onUploadClick,
  onUpdateAttachmentContent,
  onDeleteAttachment,
  onToggleWide,
  onClose,
  onToast,
}) => {
  const [zoom, setZoom] = useState(100);
  const [showToc, setShowToc] = useState(false);
  const [editSource, setEditSource] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const activeFile = attachments.find((a) => a.id === activeAttachmentId) || attachments[0];

  const rendered = useMemo(() => {
    if (!activeFile) return { html: '', headings: [] };
    return renderMarkdownDocument(activeFile.content);
  }, [activeFile]);

  if (!activeFile) return null;

  const handleMarkdownClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const copyBtn = target.closest<HTMLButtonElement>('[data-copy-code="1"]');
    if (copyBtn) {
      const codeEl = copyBtn.closest('.md-code-block')?.querySelector('pre code');
      if (codeEl) {
        navigator.clipboard?.writeText(codeEl.textContent || '');
        copyBtn.textContent = '已复制';
        window.setTimeout(() => {
          copyBtn.textContent = '复制';
        }, 1400);
        onToast('已复制代码块');
      }
    }
  };

  const scrollToHeading = (headingId: string) => {
    const el = scrollRef.current?.querySelector(`[data-md-heading="${CSS.escape(headingId)}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const adjustZoom = (delta: number) => {
    setZoom((z) => Math.max(70, Math.min(180, z + delta)));
  };

  return (
    <section
      className="file-preview"
      data-testid="file-preview-pane"
      style={{ width: `${widthPercent}%` }}
      aria-label="右侧 Markdown 预览"
    >
      <div className="file-preview__header">
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            className="file-preview__selector-btn"
            data-testid="preview-file-switcher"
            onClick={() => setDropdownOpen((v) => !v)}
          >
            <span className="file-preview__selector-name">{activeFile.name}</span>
            <ChevronDown size={15} style={{ opacity: 0.65, flexShrink: 0 }} />
          </button>

          {dropdownOpen && (
            <>
              <div style={{ position: 'fixed', inset: 0, zIndex: 75 }} onClick={() => setDropdownOpen(false)} />
              <div
                className="menu-popover"
                style={{ position: 'absolute', top: 'calc(100% + 4px)', left: 0, minWidth: 220 }}
              >
                {attachments.map((att) => (
                  <button
                    key={att.id}
                    type="button"
                    className="menu-item"
                    onClick={() => {
                      onSelectAttachment(att.id);
                      setDropdownOpen(false);
                      setEditSource(false);
                    }}
                  >
                    <FileText size={14} style={{ opacity: 0.7 }} />
                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {att.name}
                    </span>
                    {att.id === activeFile.id && <Check size={14} color="var(--accent)" />}
                  </button>
                ))}
                <div className="menu-divider" />
                <button
                  type="button"
                  className="menu-item"
                  onClick={() => {
                    setDropdownOpen(false);
                    onUploadClick();
                  }}
                >
                  <Upload size={14} />
                  <span>上传新的 Markdown 文件</span>
                </button>
              </div>
            </>
          )}
        </div>

        <div className="file-preview__actions">
          <button
            type="button"
            className="icon-btn"
            title="切换分栏宽度"
            aria-label="切换分栏宽度"
            data-testid="preview-toggle-width"
            onClick={onToggleWide}
          >
            <Columns2 size={16} strokeWidth={1.65} />
          </button>

          <button
            type="button"
            className={`icon-btn ${showToc ? 'active' : ''}`}
            title="Markdown 标题目录"
            aria-label="Markdown 标题目录"
            data-testid="preview-toggle-toc"
            onClick={() => setShowToc((v) => !v)}
          >
            <ListTree size={16} strokeWidth={1.65} />
          </button>

          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className={`icon-btn ${moreOpen ? 'active' : ''}`}
              title="文件操作"
              aria-label="文件更多操作"
              data-testid="preview-more-btn"
              onClick={() => setMoreOpen((v) => !v)}
            >
              <MoreHorizontal size={16} strokeWidth={1.65} />
            </button>

            {moreOpen && (
              <>
                <div style={{ position: 'fixed', inset: 0, zIndex: 75 }} onClick={() => setMoreOpen(false)} />
                <div
                  className="menu-popover"
                  style={{ position: 'absolute', top: 'calc(100% + 4px)', right: 0, minWidth: 176 }}
                >
                  <button
                    type="button"
                    className="menu-item"
                    onClick={() => {
                      setEditSource((v) => !v);
                      setMoreOpen(false);
                    }}
                  >
                    <FileCode2 size={14} />
                    <span>{editSource ? '返回预览模式' : '编辑 Markdown 源码'}</span>
                  </button>
                  <button
                    type="button"
                    className="menu-item"
                    onClick={() => {
                      navigator.clipboard?.writeText(activeFile.content);
                      onToast('已复制 Markdown 原文');
                      setMoreOpen(false);
                    }}
                  >
                    <Copy size={14} />
                    <span>复制原文</span>
                  </button>
                  <button
                    type="button"
                    className="menu-item"
                    onClick={() => {
                      triggerDownload(activeFile.name, activeFile.content, 'text/markdown;charset=utf-8');
                      onToast(`已下载 ${activeFile.name}`);
                      setMoreOpen(false);
                    }}
                  >
                    <Download size={14} />
                    <span>下载文件</span>
                  </button>
                  <div className="menu-divider" />
                  <button
                    type="button"
                    className="menu-item danger"
                    onClick={() => {
                      onDeleteAttachment(activeFile.id);
                      setMoreOpen(false);
                    }}
                  >
                    <Trash2 size={14} />
                    <span>移除附件</span>
                  </button>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            className="icon-btn"
            title="关闭右侧预览"
            aria-label="关闭右侧预览"
            data-testid="preview-close-btn"
            onClick={onClose}
          >
            <X size={17} strokeWidth={1.65} />
          </button>
        </div>
      </div>

      <div className="file-preview__body">
        <div
          ref={scrollRef}
          className="file-preview__scroll"
          style={{ '--file-preview-font-scale': zoom / 100 } as React.CSSProperties}
        >
          {editSource ? (
            <div style={{ maxWidth: 780, margin: '0 auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span style={{ fontSize: 12.5, color: 'var(--file-preview-muted)' }}>
                  正在编辑 {activeFile.name}（自动实时保存）
                </span>
                <button type="button" className="btn-primary" style={{ height: 28, fontSize: 12.5 }} onClick={() => setEditSource(false)}>
                  完成预览
                </button>
              </div>
              <textarea
                className="file-preview__editor-textarea"
                value={activeFile.content}
                onChange={(e) => onUpdateAttachmentContent(activeFile.id, e.target.value)}
              />
            </div>
          ) : (
            <article
              className="file-preview__markdown"
              data-testid="preview-markdown-body"
              onClick={handleMarkdownClick}
              dangerouslySetInnerHTML={{ __html: rendered.html }}
            />
          )}
        </div>

        {showToc && !editSource && (
          <aside className="file-preview__toc-drawer" data-testid="preview-toc-drawer">
            <div className="file-preview__toc-title">文档目录</div>
            {rendered.headings.length === 0 ? (
              <div style={{ padding: '4px 8px', fontSize: 12, color: 'var(--file-preview-muted)' }}>
                此 Markdown 暂无标题
              </div>
            ) : (
              rendered.headings.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  className="file-preview__toc-item"
                  style={{ paddingLeft: 8 + (h.level - 1) * 12 }}
                  title={h.text}
                  onClick={() => scrollToHeading(h.id)}
                >
                  {h.text}
                </button>
              ))
            )}
          </aside>
        )}
      </div>

      {/* Bottom-Left Floating Zoom Control Pill */}
      {!editSource && (
        <div className="file-preview__zoom-pill" data-testid="preview-zoom-pill">
          <button
            type="button"
            className="zoom-pill-btn"
            aria-label="缩小预览"
            data-testid="preview-zoom-out"
            onClick={() => adjustZoom(-10)}
          >
            <Minus size={14} />
          </button>
          <button
            type="button"
            className="zoom-pill-val"
            title="重置为 100%"
            data-testid="preview-zoom-value"
            onClick={() => setZoom(100)}
          >
            {zoom}%
          </button>
          <button
            type="button"
            className="zoom-pill-btn"
            aria-label="放大预览"
            data-testid="preview-zoom-in"
            onClick={() => adjustZoom(10)}
          >
            <Plus size={14} />
          </button>
        </div>
      )}
    </section>
  );
};
