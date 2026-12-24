import React, { useState } from 'react';
import {
  AlignLeft,
  Brackets,
  ChevronDown,
  ChevronUp,
  CheckSquare,
  Copy,
  Download,
  Focus,
  ImagePlus,
  Link2,
  Paintbrush,
  Smile,
  Table2,
  Trash2,
} from 'lucide-react';
import type { OutlineNode } from '../types';
import { HIGHLIGHT_COLORS, TEXT_COLORS, TOPIC_EMOJIS } from '../utils/richText';
import { stripHtml } from '../utils/tree';

interface TopicActionMenuProps {
  node: OutlineNode;
  x: number;
  y: number;
  onClose: () => void;
  onApplyColor: (key: string) => void;
  onApplyHighlight: (key: string) => void;
  onCopyFormatBrush: () => void;
  onFocusNode: () => void;
  onToggleCollapse: () => void;
  onEditNote: () => void;
  onAddImage: () => void;
  onToggleTodo: () => void;
  onToggleCloze: () => void;
  onToggleTable: () => void;
  onSetIcon: (emoji: string) => void;
  onDuplicate: () => void;
  onCopyLink: () => void;
  onExportBranch: () => void;
  onDeleteOnlyCurrent: () => void;
  onDelete: () => void;
}

function fmtShortTime(ts?: number): string {
  const d = new Date(ts || Date.now());
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const TopicActionMenu: React.FC<TopicActionMenuProps> = ({
  node,
  x,
  y,
  onClose,
  onApplyColor,
  onApplyHighlight,
  onCopyFormatBrush,
  onFocusNode,
  onToggleCollapse,
  onEditNote,
  onAddImage,
  onToggleTodo,
  onToggleCloze,
  onToggleTable,
  onSetIcon,
  onDuplicate,
  onCopyLink,
  onExportBranch,
  onDeleteOnlyCurrent,
  onDelete,
}) => {
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  const clampedX = Math.max(12, Math.min(x, window.innerWidth - 268));
  const clampedY = Math.max(56, Math.min(y, window.innerHeight - 540));
  const charCount = stripHtml(node.html).replace(/\s+/g, '').length;

  return (
    <>
      <div style={{ position: 'fixed', inset: 0, zIndex: 75 }} onClick={onClose} />
      <div
        className="menu-popover"
        data-testid="topic-action-menu"
        style={{ left: clampedX, top: clampedY, width: 256, maxHeight: 'calc(100vh - 76px)', overflowY: 'auto' }}
      >
        {/* Text Color Row (6 Mubu colors) */}
        <div style={{ padding: '4px 8px 2px', fontSize: 11.5, color: 'var(--text-muted)' }}>字体颜色</div>
        <div className="swatch-grid" style={{ justifyContent: 'space-between', padding: '2px 8px 6px' }}>
          {TEXT_COLORS.map((c) => (
            <button
              key={c.key}
              type="button"
              className="swatch-btn"
              title={c.label}
              style={{ color: c.swatch, background: 'var(--bg-paper)' }}
              onClick={() => {
                onApplyColor(c.key);
                onClose();
              }}
            >
              A
            </button>
          ))}
        </div>

        {/* Highlight Row (7 Mubu colors + clear) */}
        <div style={{ padding: '2px 8px 2px', fontSize: 11.5, color: 'var(--text-muted)' }}>荧光笔（7 色）</div>
        <div className="swatch-grid" style={{ justifyContent: 'space-between', padding: '2px 8px 6px', gap: 4 }}>
          {HIGHLIGHT_COLORS.map((c) => (
            <button
              key={c.key}
              type="button"
              className="swatch-btn"
              title={c.label}
              style={{
                width: 22,
                height: 22,
                background: c.bg === 'transparent' ? 'var(--bg-paper)' : c.bg,
                borderStyle: c.key === 'none' ? 'dashed' : 'solid',
              }}
              onClick={() => {
                onApplyHighlight(c.key);
                onClose();
              }}
            >
              {c.key === 'none' ? '×' : ''}
            </button>
          ))}
        </div>

        <div className="menu-divider" />

        <button
          type="button"
          className="menu-item"
          data-testid="topic-menu-focus"
          onClick={() => { onFocusNode(); onClose(); }}
        >
          <Focus size={15} strokeWidth={1.65} />
          <span>聚焦主题</span>
          <span className="menu-shortcut">⌘ + ]</span>
        </button>

        {node.children.length > 0 && (
          <button
            type="button"
            className="menu-item"
            data-testid="topic-menu-collapse"
            onClick={() => { onToggleCollapse(); onClose(); }}
          >
            {node.collapsed ? <ChevronDown size={15} strokeWidth={1.65} /> : <ChevronUp size={15} strokeWidth={1.65} />}
            <span>{node.collapsed ? '展开' : '折叠'}</span>
            <span className="menu-shortcut">⌘ + .</span>
          </button>
        )}

        <button
          type="button"
          className="menu-item"
          data-testid="topic-menu-note"
          onClick={() => { onEditNote(); onClose(); }}
        >
          <AlignLeft size={15} strokeWidth={1.65} />
          <span>编辑描述</span>
          <span className="menu-shortcut">⇧ + Enter</span>
        </button>

        <button
          type="button"
          className="menu-item"
          data-testid="topic-menu-image"
          onClick={() => { onAddImage(); onClose(); }}
        >
          <ImagePlus size={15} strokeWidth={1.65} />
          <span>添加图片</span>
        </button>

        <button
          type="button"
          className="menu-item"
          data-testid="topic-menu-table"
          onClick={() => { onToggleTable(); onClose(); }}
        >
          <Table2 size={15} strokeWidth={1.65} />
          <span>{node.table ? '删除表格' : '添加表格'}</span>
          <span className="menu-shortcut">⌘+⌥+T</span>
        </button>

        <button
          type="button"
          className="menu-item"
          data-testid="topic-menu-cloze"
          onClick={() => { onToggleCloze(); onClose(); }}
        >
          <Brackets size={15} strokeWidth={1.65} />
          <span>{node.html.includes('data-cloze') ? '取消挖空' : '添加挖空'}</span>
          <span className="menu-shortcut">⌘+⇧+X</span>
        </button>

        <button
          type="button"
          className="menu-item"
          data-testid="topic-menu-todo"
          onClick={() => { onToggleTodo(); onClose(); }}
        >
          <CheckSquare size={15} strokeWidth={1.65} />
          <span>{node.checked !== null && node.checked !== undefined ? '取消待办' : '添加待办'}</span>
          <span className="menu-shortcut">⌘+⇧+L</span>
        </button>

        <button
          type="button"
          className="menu-item"
          data-testid="topic-menu-brush"
          onClick={() => { onCopyFormatBrush(); onClose(); }}
        >
          <Paintbrush size={15} strokeWidth={1.65} />
          <span>格式刷复制样式</span>
          <span className="menu-shortcut">⌘+⇧+C</span>
        </button>

        <button
          type="button"
          className="menu-item"
          data-testid="topic-menu-icon"
          onClick={() => setShowEmojiPicker((v) => !v)}
        >
          <Smile size={15} strokeWidth={1.65} />
          <span>{node.icon ? `更换图标 (${node.icon})` : '添加图标'}</span>
        </button>

        {showEmojiPicker && (
          <div style={{ padding: '6px 6px 8px', display: 'flex', flexWrap: 'wrap', gap: 3, background: 'var(--bg-muted)', borderRadius: 8, margin: '4px 4px' }}>
            {TOPIC_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                className="icon-btn sm"
                style={{ width: 26, height: 26, fontSize: 15 }}
                onClick={() => {
                  onSetIcon(em);
                  onClose();
                }}
              >
                {em}
              </button>
            ))}
            {node.icon && (
              <button
                type="button"
                className="btn-secondary"
                style={{ width: '100%', height: 26, fontSize: 12, marginTop: 4 }}
                onClick={() => {
                  onSetIcon('');
                  onClose();
                }}
              >
                恢复默认圆点
              </button>
            )}
          </div>
        )}

        <div className="menu-divider" />

        <button
          type="button"
          className="menu-item"
          data-testid="topic-menu-duplicate"
          onClick={() => { onDuplicate(); onClose(); }}
        >
          <Copy size={15} strokeWidth={1.65} />
          <span>复制主题</span>
          <span className="menu-shortcut">⌘ + D</span>
        </button>

        <button
          type="button"
          className="menu-item"
          data-testid="topic-menu-copy-link"
          onClick={() => { onCopyLink(); onClose(); }}
        >
          <Link2 size={15} strokeWidth={1.65} />
          <span>复制主题链接</span>
        </button>

        <button
          type="button"
          className="menu-item"
          data-testid="topic-menu-export"
          onClick={() => { onExportBranch(); onClose(); }}
        >
          <Download size={15} strokeWidth={1.65} />
          <span>导出分支</span>
        </button>

        <div className="menu-divider" />

        {node.children.length > 0 && (
          <button
            type="button"
            className="menu-item"
            data-testid="topic-menu-delete-only"
            onClick={() => { onDeleteOnlyCurrent(); onClose(); }}
          >
            <Trash2 size={15} strokeWidth={1.65} />
            <span>仅删除当前主题</span>
          </button>
        )}

        <button
          type="button"
          className="menu-item danger"
          data-testid="topic-menu-delete"
          onClick={() => { onDelete(); onClose(); }}
        >
          <Trash2 size={15} strokeWidth={1.65} />
          <span>删除当前及下级</span>
        </button>

        <div className="menu-divider" />
        <div className="menu-footer-meta">
          <div>编辑于：{fmtShortTime(node.updatedAt)}</div>
          <div>主题字数：{charCount}</div>
        </div>
      </div>
    </>
  );
};
