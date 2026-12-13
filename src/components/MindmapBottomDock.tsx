import React, { useRef, useState } from 'react';
import {
  AlignLeft,
  Bold,
  Brackets,
  CheckSquare,
  Code2,
  Highlighter,
  ImagePlus,
  Italic,
  Link2,
  MoreHorizontal,
  Paintbrush,
  Spline,
  Strikethrough,
  Table2,
  Underline,
} from 'lucide-react';
import type { FormatBrush, OutlineNode } from '../types';
import { HIGHLIGHT_COLORS, TEXT_COLORS, type InlineFormatAction } from '../utils/richText';

interface MindmapBottomDockProps {
  selectedNode: OutlineNode | null;
  isRootSelected: boolean;
  formatBrush: FormatBrush | null;
  connectingFromId: string | null;
  hasSummary: boolean;
  onFormatNode: (action: InlineFormatAction) => void;
  onToggleFormatBrush: (continuous: boolean) => void;
  onToggleTodo: () => void;
  onToggleCloze: () => void;
  onToggleTable: () => void;
  onOpenNoteEditor: () => void;
  onAddImage: () => void;
  onOpenLinkInput: (url: string) => void;
  onToggleCode: () => void;
  onStartConnection: () => void;
  onToggleSummary: () => void;
  onOpenMoreMenu: (x: number, y: number) => void;
}

export const MindmapBottomDock: React.FC<MindmapBottomDockProps> = ({
  selectedNode,
  isRootSelected,
  formatBrush,
  connectingFromId,
  hasSummary,
  onFormatNode,
  onToggleFormatBrush,
  onToggleTodo,
  onToggleCloze,
  onToggleTable,
  onOpenNoteEditor,
  onAddImage,
  onOpenLinkInput,
  onToggleCode,
  onStartConnection,
  onToggleSummary,
  onOpenMoreMenu,
}) => {
  const [hoverSub, setHoverSub] = useState<'aa' | 'hl' | 'color' | 'link' | null>(null);
  const [linkDraft, setLinkDraft] = useState('');
  const hideTimer = useRef<number | null>(null);

  const openSub = (key: 'aa' | 'hl' | 'color') => {
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    setHoverSub(key);
  };
  const closeSubLater = () => {
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      setHoverSub((curr) => (curr === 'link' ? curr : null));
    }, 200);
  };

  const disabled = !selectedNode && !isRootSelected;
  const nodeOnlyDisabled = !selectedNode;

  return (
    <div
      className="mindmap-bottom-dock mubu-dark-dock"
      data-testid="mindmap-bottom-dock"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Group 1: Aa (hover B/I/U/S) | 🖍️ (hover 7 HL colors) | A (hover 6 text colors) | 🖌️ Format Painter */}
      <div
        className="mm-dock-slot"
        onMouseEnter={() => !nodeOnlyDisabled && openSub('aa')}
        onMouseLeave={closeSubLater}
      >
        <button
          type="button"
          className={`mm-dock-btn ${hoverSub === 'aa' ? 'active' : ''}`}
          disabled={nodeOnlyDisabled}
          title="文字样式 (B / I / U / S)"
          data-testid="mm-dock-aa"
          onClick={() => openSub('aa')}
        >
          <span style={{ fontSize: 14, fontWeight: 500, letterSpacing: '-0.5px' }}>Aa</span>
        </button>

        {hoverSub === 'aa' && !nodeOnlyDisabled && (
          <div
            className="mm-dock-subbar"
            data-testid="mm-dock-aa-sub"
            onMouseEnter={() => openSub('aa')}
            onMouseLeave={closeSubLater}
          >
            <button type="button" className="mm-dock-btn" title="加粗 (⌘B)" data-testid="mm-fmt-bold" onClick={() => onFormatNode({ type: 'bold' })}>
              <Bold size={15} strokeWidth={2.2} />
            </button>
            <button type="button" className="mm-dock-btn" title="斜体 (⌘I)" data-testid="mm-fmt-italic" onClick={() => onFormatNode({ type: 'italic' })}>
              <Italic size={15} strokeWidth={2} />
            </button>
            <button type="button" className="mm-dock-btn" title="下划线 (⌘U)" data-testid="mm-fmt-underline" onClick={() => onFormatNode({ type: 'underline' })}>
              <Underline size={15} strokeWidth={2} />
            </button>
            <button type="button" className="mm-dock-btn" title="删除线" data-testid="mm-fmt-strike" onClick={() => onFormatNode({ type: 'strike' })}>
              <Strikethrough size={15} strokeWidth={2} />
            </button>
          </div>
        )}
      </div>

      {/* Highlight 7 Colors */}
      <div
        className="mm-dock-slot"
        onMouseEnter={() => !nodeOnlyDisabled && openSub('hl')}
        onMouseLeave={closeSubLater}
      >
        <button
          type="button"
          className={`mm-dock-btn ${hoverSub === 'hl' ? 'active' : ''}`}
          disabled={nodeOnlyDisabled}
          title="荧光笔高亮（7 色）"
          data-testid="mm-dock-hl"
          onClick={() => openSub('hl')}
        >
          <Highlighter size={15} strokeWidth={1.9} />
          <span className="mm-dock-underline" style={{ background: '#e6de2c' }} />
        </button>

        {hoverSub === 'hl' && !nodeOnlyDisabled && (
          <div
            className="mm-dock-subbar"
            data-testid="mm-dock-hl-sub"
            onMouseEnter={() => openSub('hl')}
            onMouseLeave={closeSubLater}
          >
            {HIGHLIGHT_COLORS.map((c) => (
              <button
                key={c.key}
                type="button"
                className="mm-dock-swatch"
                title={c.label}
                data-testid={`mm-hl-${c.key}`}
                style={{
                  background: c.key === 'none' ? 'transparent' : c.solid,
                  border: c.key === 'none' ? '1.5px solid #8a8a96' : 'none',
                }}
                onClick={() => {
                  onFormatNode({ type: 'highlight', key: c.key });
                  setHoverSub(null);
                }}
              >
                {c.key === 'none' && <span style={{ color: '#aaa', fontSize: 13 }}>/</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Text Color 6 Colors */}
      <div
        className="mm-dock-slot"
        onMouseEnter={() => !nodeOnlyDisabled && openSub('color')}
        onMouseLeave={closeSubLater}
      >
        <button
          type="button"
          className={`mm-dock-btn ${hoverSub === 'color' ? 'active' : ''}`}
          disabled={nodeOnlyDisabled}
          title="文字颜色（6 色）"
          data-testid="mm-dock-color"
          onClick={() => openSub('color')}
        >
          <span style={{ fontSize: 14, fontWeight: 600 }}>A</span>
          <span className="mm-dock-underline" style={{ background: '#ef042a' }} />
        </button>

        {hoverSub === 'color' && !nodeOnlyDisabled && (
          <div
            className="mm-dock-subbar"
            data-testid="mm-dock-color-sub"
            onMouseEnter={() => openSub('color')}
            onMouseLeave={closeSubLater}
          >
            {TEXT_COLORS.map((c) => (
              <button
                key={c.key}
                type="button"
                className="mm-dock-btn"
                title={c.label}
                data-testid={`mm-tc-${c.key}`}
                style={{ color: c.key === 'default' ? '#e4e4ec' : c.swatch, fontWeight: 600, fontSize: 14 }}
                onClick={() => {
                  onFormatNode({ type: 'color', key: c.key });
                  setHoverSub(null);
                }}
              >
                A
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Format Painter */}
      <button
        type="button"
        className={`mm-dock-btn ${formatBrush ? 'active' : ''}`}
        disabled={nodeOnlyDisabled}
        title="格式刷 (⌘+⇧+C)，双击连续使用"
        data-testid="mm-dock-brush"
        onClick={() => onToggleFormatBrush(false)}
        onDoubleClick={() => onToggleFormatBrush(true)}
      >
        <Paintbrush size={15} strokeWidth={1.85} />
      </button>

      <span className="mm-dock-sep" />

      {/* Group 2: Todo | Cloze | Table | Note | Image | Link | Code */}
      <button
        type="button"
        className={`mm-dock-btn ${selectedNode && selectedNode.checked !== null && selectedNode.checked !== undefined ? 'active' : ''}`}
        disabled={nodeOnlyDisabled}
        title="待办 (⌘+⇧+L)"
        data-testid="mm-dock-todo"
        onClick={onToggleTodo}
      >
        <CheckSquare size={15} strokeWidth={1.85} />
      </button>

      <button
        type="button"
        className={`mm-dock-btn ${selectedNode?.html.includes('data-cloze') ? 'active' : ''}`}
        disabled={nodeOnlyDisabled}
        title="挖空 (⌘+⇧+X)"
        data-testid="mm-dock-cloze"
        onClick={onToggleCloze}
      >
        <Brackets size={15} strokeWidth={1.85} />
      </button>

      <button
        type="button"
        className={`mm-dock-btn ${selectedNode?.table ? 'active' : ''}`}
        disabled={nodeOnlyDisabled}
        title="表格 (⌘+⌥+T)"
        data-testid="mm-dock-table"
        onClick={onToggleTable}
      >
        <Table2 size={15} strokeWidth={1.85} />
      </button>

      <button
        type="button"
        className={`mm-dock-btn ${selectedNode?.note ? 'active' : ''}`}
        disabled={nodeOnlyDisabled}
        title="描述 (⇧+Enter)"
        data-testid="mm-dock-note"
        onClick={onOpenNoteEditor}
      >
        <AlignLeft size={15} strokeWidth={1.85} />
      </button>

      <button
        type="button"
        className="mm-dock-btn"
        disabled={nodeOnlyDisabled}
        title="图片 (⌥+Enter)"
        data-testid="mm-dock-image"
        onClick={onAddImage}
      >
        <ImagePlus size={15} strokeWidth={1.85} />
      </button>

      <div className="mm-dock-slot">
        <button
          type="button"
          className={`mm-dock-btn ${hoverSub === 'link' ? 'active' : ''}`}
          disabled={nodeOnlyDisabled}
          title="链接 (⌘+K)"
          data-testid="mm-dock-link"
          onClick={() => setHoverSub((s) => (s === 'link' ? null : 'link'))}
        >
          <Link2 size={15} strokeWidth={1.85} />
        </button>
        {hoverSub === 'link' && !nodeOnlyDisabled && (
          <div className="mm-dock-subbar" style={{ padding: '6px 8px', gap: 6 }}>
            <input
              autoFocus
              value={linkDraft}
              placeholder="输入链接 https://..."
              onChange={(e) => setLinkDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && linkDraft.trim()) {
                  onOpenLinkInput(linkDraft.trim());
                  setLinkDraft('');
                  setHoverSub(null);
                }
                if (e.key === 'Escape') setHoverSub(null);
              }}
              style={{
                width: 196,
                height: 26,
                borderRadius: 5,
                border: '1px solid #484852',
                background: '#19191d',
                color: '#f2f2f6',
                padding: '0 8px',
                fontSize: 12.5,
                outline: 0,
              }}
            />
            <button
              type="button"
              className="btn-primary"
              style={{ height: 26, padding: '0 10px', fontSize: 12 }}
              onClick={() => {
                if (linkDraft.trim()) {
                  onOpenLinkInput(linkDraft.trim());
                  setLinkDraft('');
                  setHoverSub(null);
                }
              }}
            >
              确定
            </button>
          </div>
        )}
      </div>

      <button
        type="button"
        className={`mm-dock-btn ${selectedNode?.html.includes('inline-code') ? 'active' : ''}`}
        disabled={nodeOnlyDisabled}
        title="代码块 (⌥+L)"
        data-testid="mm-dock-code"
        onClick={onToggleCode}
      >
        <Code2 size={15} strokeWidth={1.85} />
      </button>

      <span className="mm-dock-sep" />

      {/* Group 3: Connect (⇄) | Summary (}-) | More (⋯) */}
      <button
        type="button"
        className={`mm-dock-btn ${connectingFromId ? 'active' : ''}`}
        disabled={disabled}
        title="连接（点击后选择目标节点绘制关联连线）"
        data-testid="mm-dock-connect"
        onClick={onStartConnection}
      >
        <Spline size={15} strokeWidth={1.85} />
      </button>

      <button
        type="button"
        className={`mm-dock-btn ${hasSummary ? 'active' : ''}`}
        disabled={nodeOnlyDisabled}
        title="概要（为当前节点分支添加大括号概要）"
        data-testid="mm-dock-summary"
        onClick={onToggleSummary}
      >
        <span style={{ fontFamily: 'ui-monospace, monospace', fontWeight: 700, fontSize: 13 }}>{'}-'}</span>
      </button>

      <button
        type="button"
        className="mm-dock-btn"
        disabled={disabled}
        title="更多节点操作"
        data-testid="mm-dock-more"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          onOpenMoreMenu(r.left - 180, r.top - 360);
        }}
      >
        <MoreHorizontal size={16} />
      </button>
    </div>
  );
};
