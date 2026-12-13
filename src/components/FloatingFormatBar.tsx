import React, { useState } from 'react';
import {
  AlignLeft,
  Bold,
  Brackets,
  CheckSquare,
  Code2,
  Download,
  Eraser,
  Focus,
  Highlighter,
  ImagePlus,
  Italic,
  Link2,
  MoreHorizontal,
  Paintbrush,
  Smile,
  Strikethrough,
  Table2,
  Trash2,
  Underline,
} from 'lucide-react';
import type { InlineFormatAction } from '../utils/richText';
import { HIGHLIGHT_COLORS, TEXT_COLORS, TOPIC_EMOJIS } from '../utils/richText';

export interface FloatToolbarState {
  nodeId: string;
  top: number;
  left: number;
  formats: {
    bold: boolean;
    italic: boolean;
    underline: boolean;
    strike: boolean;
    code: boolean;
    cloze: boolean;
    highlight: string | null;
    color: string | null;
    link: string | null;
  };
  heading: 0 | 1 | 2 | 3;
  hasTodo: boolean;
  hasTable: boolean;
}

interface FloatingFormatBarProps {
  state: FloatToolbarState;
  hasFormatBrush: boolean;
  onFormat: (action: InlineFormatAction) => void;
  onSetHeading: (level: 0 | 1 | 2 | 3) => void;
  onToggleFormatBrush: (continuous: boolean) => void;
  onToggleTodo: () => void;
  onToggleTable: () => void;
  onEditNote: () => void;
  onAddImage: () => void;
  onSetIcon: (emoji: string) => void;
  onFocusNode: () => void;
  onCopyLink: () => void;
  onExportBranch: () => void;
  onDeleteNode: () => void;
}

export const FloatingFormatBar: React.FC<FloatingFormatBarProps> = ({
  state,
  hasFormatBrush,
  onFormat,
  onSetHeading,
  onToggleFormatBrush,
  onToggleTodo,
  onToggleTable,
  onEditNote,
  onAddImage,
  onSetIcon,
  onFocusNode,
  onCopyLink,
  onExportBranch,
  onDeleteNode,
}) => {
  const [panel, setPanel] = useState<'hl' | 'color' | 'heading' | 'link' | 'more' | 'emoji' | null>(null);
  const [linkUrl, setLinkUrl] = useState(state.formats.link || '');

  const keepSelection = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const clampedLeft = Math.max(12, Math.min(state.left, window.innerWidth - 560));
  const clampedTop = Math.max(58, state.top);

  return (
    <div
      className="float-toolbar"
      data-testid="floating-format-bar"
      style={{ top: clampedTop, left: clampedLeft }}
      onMouseDown={(e) => {
        if ((e.target as HTMLElement).tagName !== 'INPUT') {
          e.preventDefault();
        }
      }}
    >
      <button
        type="button"
        className={`float-btn ${state.formats.bold ? 'active' : ''}`}
        title="加粗 (⌘B)"
        aria-label="加粗"
        data-testid="fmt-bold"
        onMouseDown={keepSelection}
        onClick={() => onFormat({ type: 'bold' })}
      >
        <Bold size={15} strokeWidth={2.2} />
      </button>

      <button
        type="button"
        className={`float-btn ${state.formats.italic ? 'active' : ''}`}
        title="斜体 (⌘I)"
        aria-label="斜体"
        data-testid="fmt-italic"
        onMouseDown={keepSelection}
        onClick={() => onFormat({ type: 'italic' })}
      >
        <Italic size={15} strokeWidth={2} />
      </button>

      <button
        type="button"
        className={`float-btn ${state.formats.underline ? 'active' : ''}`}
        title="下划线 (⌘U)"
        aria-label="下划线"
        data-testid="fmt-underline"
        onMouseDown={keepSelection}
        onClick={() => onFormat({ type: 'underline' })}
      >
        <Underline size={15} strokeWidth={2} />
      </button>

      <button
        type="button"
        className={`float-btn ${state.formats.strike ? 'active' : ''}`}
        title="删除线"
        aria-label="删除线"
        data-testid="fmt-strike"
        onMouseDown={keepSelection}
        onClick={() => onFormat({ type: 'strike' })}
      >
        <Strikethrough size={15} strokeWidth={2} />
      </button>

      {/* Highlight Picker (7 exact Mubu colors + clear) */}
      <div style={{ position: 'relative' }}>
        <button
          type="button"
          className={`float-btn ${state.formats.highlight ? 'active' : ''}`}
          title="荧光笔高亮（7 色）"
          aria-label="荧光笔高亮"
          data-testid="fmt-highlight"
          onMouseDown={keepSelection}
          onClick={() => setPanel((p) => (p === 'hl' ? null : 'hl'))}
        >
          <Highlighter size={15} strokeWidth={2} />
          <span
            style={{
              position: 'absolute',
              bottom: 3,
              left: 6,
              right: 6,
              height: 2.5,
              borderRadius: 2,
              background: '#e6de2c',
            }}
          />
        </button>
        {panel === 'hl' && (
          <div className="float-subbar" style={{ left: -60, right: 'auto' }}>
            <div className="swatch-grid">
              {HIGHLIGHT_COLORS.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  className="swatch-btn"
                  title={c.label}
                  data-testid={`fmt-hl-${c.key}`}
                  style={{
                    background: c.bg === 'transparent' ? 'var(--bg-surface)' : c.bg,
                    borderStyle: c.key === 'none' ? 'dashed' : 'solid',
                  }}
                  onMouseDown={keepSelection}
                  onClick={() => {
                    onFormat({ type: 'highlight', key: c.key });
                    setPanel(null);
                  }}
                >
                  {c.key === 'none' ? '×' : ''}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Text Color Picker (6 exact Mubu colors) */}
      <div style={{ position: 'relative' }}>
        <button
          type="button"
          className={`float-btn ${state.formats.color ? 'active' : ''}`}
          title="文字颜色（6 色）"
          aria-label="文字颜色"
          data-testid="fmt-color"
          onMouseDown={keepSelection}
          onClick={() => setPanel((p) => (p === 'color' ? null : 'color'))}
        >
          <span style={{ fontWeight: 700, fontSize: 14 }}>A</span>
          <span
            style={{
              position: 'absolute',
              bottom: 3,
              left: 6,
              right: 6,
              height: 2.5,
              borderRadius: 2,
              background: '#ef042a',
            }}
          />
        </button>
        {panel === 'color' && (
          <div className="float-subbar" style={{ left: -50, right: 'auto' }}>
            <div className="swatch-grid">
              {TEXT_COLORS.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  className="swatch-btn"
                  title={c.label}
                  data-testid={`fmt-tc-${c.key}`}
                  style={{ color: c.swatch, background: 'var(--bg-surface)' }}
                  onMouseDown={keepSelection}
                  onClick={() => {
                    onFormat({ type: 'color', key: c.key });
                    setPanel(null);
                  }}
                >
                  A
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Heading Level */}
      <div style={{ position: 'relative' }}>
        <button
          type="button"
          className={`float-btn ${state.heading > 0 ? 'active' : ''}`}
          title="标题样式 (H1/H2/H3)"
          aria-label="标题样式"
          data-testid="fmt-heading"
          onMouseDown={keepSelection}
          onClick={() => setPanel((p) => (p === 'heading' ? null : 'heading'))}
        >
          <span style={{ fontSize: 12.5, fontWeight: 700 }}>
            {state.heading > 0 ? `H${state.heading}` : 'H1'}
          </span>
        </button>
        {panel === 'heading' && (
          <div className="float-subbar" style={{ left: -30, right: 'auto' }}>
            {([
              [1, 'H1'],
              [2, 'H2'],
              [3, 'H3'],
              [0, '正文'],
            ] as const).map(([lvl, lbl]) => (
              <button
                key={lvl}
                type="button"
                className={`float-btn ${state.heading === lvl ? 'active' : ''}`}
                style={{ width: 'auto', padding: '0 8px', fontSize: 12.5 }}
                onMouseDown={keepSelection}
                onClick={() => {
                  onSetHeading(lvl);
                  setPanel(null);
                }}
              >
                {lbl}
              </button>
            ))}
          </div>
        )}
      </div>

      <button
        type="button"
        className={`float-btn ${hasFormatBrush ? 'active' : ''}`}
        title="格式刷 (⌘+⇧+C)，双击连续使用"
        aria-label="格式刷"
        data-testid="fmt-brush"
        onMouseDown={keepSelection}
        onClick={() => onToggleFormatBrush(false)}
        onDoubleClick={() => onToggleFormatBrush(true)}
      >
        <Paintbrush size={15} strokeWidth={1.85} />
      </button>

      <button
        type="button"
        className="float-btn"
        title="清除格式"
        aria-label="清除格式"
        onMouseDown={keepSelection}
        onClick={() => onFormat({ type: 'clear' })}
      >
        <Eraser size={15} strokeWidth={1.85} />
      </button>

      <span className="float-sep" />

      <button
        type="button"
        className={`float-btn ${state.formats.cloze ? 'active' : ''}`}
        title="挖空记忆 (⌘+⇧+X)"
        aria-label="挖空"
        data-testid="fmt-cloze"
        onMouseDown={keepSelection}
        onClick={() => onFormat({ type: 'cloze' })}
      >
        <Brackets size={15} strokeWidth={1.9} />
      </button>

      <button
        type="button"
        className={`float-btn ${state.hasTable ? 'active' : ''}`}
        title="插入/删除表格 (⌘+⌥+T)"
        aria-label="表格"
        data-testid="fmt-table"
        onMouseDown={keepSelection}
        onClick={onToggleTable}
      >
        <Table2 size={15} strokeWidth={1.85} />
      </button>

      <button
        type="button"
        className={`float-btn ${state.formats.code ? 'active' : ''}`}
        title="行内代码 (⌥L)"
        aria-label="行内代码"
        data-testid="fmt-code"
        onMouseDown={keepSelection}
        onClick={() => onFormat({ type: 'code' })}
      >
        <Code2 size={15} strokeWidth={1.9} />
      </button>

      <button
        type="button"
        className={`float-btn ${state.hasTodo ? 'active' : ''}`}
        title="添加/取消待办 (⌘+⇧+L)"
        aria-label="添加待办"
        onMouseDown={keepSelection}
        onClick={onToggleTodo}
      >
        <CheckSquare size={15} strokeWidth={1.85} />
      </button>

      <button
        type="button"
        className="float-btn"
        title="编辑描述 (⇧+Enter)"
        aria-label="编辑描述"
        onMouseDown={keepSelection}
        onClick={onEditNote}
      >
        <AlignLeft size={15} strokeWidth={1.85} />
      </button>

      <button
        type="button"
        className="float-btn"
        title="添加图片"
        aria-label="添加图片"
        onMouseDown={keepSelection}
        onClick={onAddImage}
      >
        <ImagePlus size={15} strokeWidth={1.85} />
      </button>

      {/* Link Popover */}
      <div style={{ position: 'relative' }}>
        <button
          type="button"
          className={`float-btn ${state.formats.link ? 'active' : ''}`}
          title="插入链接 (⌘K)"
          aria-label="插入链接"
          data-testid="fmt-link"
          onMouseDown={keepSelection}
          onClick={() => {
            setLinkUrl(state.formats.link || '');
            setPanel((p) => (p === 'link' ? null : 'link'));
          }}
        >
          <Link2 size={15} strokeWidth={1.9} />
        </button>
        {panel === 'link' && (
          <div className="float-subbar" style={{ right: -20, padding: '6px 8px', gap: 6 }}>
            <input
              autoFocus
              placeholder="输入链接地址 https://..."
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && linkUrl.trim()) {
                  onFormat({ type: 'link', url: linkUrl.trim() });
                  setPanel(null);
                }
                if (e.key === 'Escape') setPanel(null);
              }}
              style={{
                width: 210,
                height: 28,
                border: '1px solid var(--border-medium)',
                borderRadius: 6,
                padding: '0 8px',
                fontSize: 12.5,
                background: 'var(--bg-paper)',
                outline: 0,
              }}
            />
            <button
              type="button"
              className="btn-primary"
              style={{ height: 28, padding: '0 10px', fontSize: 12 }}
              onClick={() => {
                if (linkUrl.trim()) {
                  onFormat({ type: 'link', url: linkUrl.trim() });
                  setPanel(null);
                }
              }}
            >
              确定
            </button>
          </div>
        )}
      </div>

      {/* '...' Floating Mini-Bar */}
      <div style={{ position: 'relative' }}>
        <button
          type="button"
          className={`float-btn ${panel === 'more' || panel === 'emoji' ? 'active' : ''}`}
          title="更多操作"
          aria-label="更多格式操作"
          data-testid="fmt-more"
          onMouseDown={keepSelection}
          onClick={() => setPanel((p) => (p === 'more' ? null : 'more'))}
        >
          <MoreHorizontal size={16} />
        </button>

        {panel === 'more' && (
          <div className="float-subbar" data-testid="fmt-more-bar">
            <button
              type="button"
              className="float-btn"
              title="设置主题图标"
              aria-label="设置主题图标"
              onMouseDown={keepSelection}
              onClick={() => setPanel('emoji')}
            >
              <Smile size={16} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className="float-btn"
              title="行内代码"
              aria-label="行内代码"
              onMouseDown={keepSelection}
              onClick={() => {
                onFormat({ type: 'code' });
                setPanel(null);
              }}
            >
              <Code2 size={16} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className="float-btn"
              title="进入聚焦此主题 (⌘+])"
              aria-label="聚焦主题"
              onMouseDown={keepSelection}
              onClick={() => {
                onFocusNode();
                setPanel(null);
              }}
            >
              <Focus size={16} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className="float-btn"
              title="复制主题链接"
              aria-label="复制主题链接"
              onMouseDown={keepSelection}
              onClick={() => {
                onCopyLink();
                setPanel(null);
              }}
            >
              <Link2 size={16} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className="float-btn"
              title="导出此分支为 Markdown"
              aria-label="导出分支"
              onMouseDown={keepSelection}
              onClick={() => {
                onExportBranch();
                setPanel(null);
              }}
            >
              <Download size={16} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className="float-btn danger"
              title="删除此主题"
              aria-label="删除主题"
              onMouseDown={keepSelection}
              onClick={() => {
                onDeleteNode();
                setPanel(null);
              }}
            >
              <Trash2 size={16} strokeWidth={1.75} />
            </button>
          </div>
        )}

        {panel === 'emoji' && (
          <div
            className="float-subbar"
            style={{ width: 248, flexWrap: 'wrap', padding: 8, gap: 4, justifyContent: 'flex-start' }}
          >
            {TOPIC_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                className="float-btn"
                style={{ width: 28, height: 28, fontSize: 16 }}
                onMouseDown={keepSelection}
                onClick={() => {
                  onSetIcon(em);
                  setPanel(null);
                }}
              >
                {em}
              </button>
            ))}
            <button
              type="button"
              className="btn-secondary"
              style={{ width: '100%', height: 26, fontSize: 12, marginTop: 4 }}
              onMouseDown={keepSelection}
              onClick={() => {
                onSetIcon('');
                setPanel(null);
              }}
            >
              恢复默认圆点
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
