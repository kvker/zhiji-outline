import React from 'react';
import type { OutlineNode } from '../types';

interface MindmapContextMenuProps {
  x: number;
  y: number;
  node: OutlineNode | null;
  isRoot: boolean;
  hasClipboard: boolean;
  onClose: () => void;
  onInsertSibling: () => void;
  onInsertChild: () => void;
  onInsertParent: () => void;
  onCopy: () => void;
  onCut: () => void;
  onPaste: () => void;
  onDuplicate: () => void;
  onDeleteOnlyCurrent: () => void;
  onDeleteSubtree: () => void;
  onToggleCollapseChildren: () => void;
  onToggleCollapseSiblings: () => void;
  onDrillInto: () => void;
}

export const MindmapContextMenu: React.FC<MindmapContextMenuProps> = ({
  x,
  y,
  node,
  isRoot,
  hasClipboard,
  onClose,
  onInsertSibling,
  onInsertChild,
  onInsertParent,
  onCopy,
  onCut,
  onPaste,
  onDuplicate,
  onDeleteOnlyCurrent,
  onDeleteSubtree,
  onToggleCollapseChildren,
  onToggleCollapseSiblings,
  onDrillInto,
}) => {
  const left = Math.max(12, Math.min(x, window.innerWidth - 256));
  const top = Math.max(58, Math.min(y, window.innerHeight - 405));

  return (
    <>
      <div
        style={{ position: 'fixed', inset: 0, zIndex: 85 }}
        onClick={onClose}
        onContextMenu={(e) => {
          e.preventDefault();
          onClose();
        }}
      />
      <div
        className="mm-context-menu"
        data-testid="mm-context-menu"
        style={{ left, top }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="mm-ctx-item"
          disabled={isRoot}
          data-testid="mm-ctx-sibling"
          onClick={() => { onInsertSibling(); onClose(); }}
        >
          <span>插入同级主题</span>
          <span className="mm-ctx-kbd">Enter</span>
        </button>
        <button
          type="button"
          className="mm-ctx-item"
          data-testid="mm-ctx-child"
          onClick={() => { onInsertChild(); onClose(); }}
        >
          <span>插入下级主题</span>
          <span className="mm-ctx-kbd">Tab</span>
        </button>
        <button
          type="button"
          className="mm-ctx-item"
          disabled={isRoot}
          data-testid="mm-ctx-parent"
          onClick={() => { onInsertParent(); onClose(); }}
        >
          <span>插入上级主题</span>
          <span className="mm-ctx-kbd">⇧ + Tab</span>
        </button>

        <div className="mm-ctx-divider" />

        <button
          type="button"
          className="mm-ctx-item"
          disabled={isRoot}
          onClick={() => { onCopy(); onClose(); }}
        >
          <span>复制</span>
          <span className="mm-ctx-kbd">⌘ + C</span>
        </button>
        <button
          type="button"
          className="mm-ctx-item"
          disabled={isRoot}
          onClick={() => { onCut(); onClose(); }}
        >
          <span>剪切</span>
          <span className="mm-ctx-kbd">⌘ + X</span>
        </button>
        <button
          type="button"
          className="mm-ctx-item"
          disabled={!hasClipboard}
          onClick={() => { onPaste(); onClose(); }}
        >
          <span>粘贴</span>
          <span className="mm-ctx-kbd">⌘ + V</span>
        </button>
        <button
          type="button"
          className="mm-ctx-item"
          disabled={isRoot}
          data-testid="mm-ctx-duplicate"
          onClick={() => { onDuplicate(); onClose(); }}
        >
          <span>创建副本</span>
          <span className="mm-ctx-kbd">⌘ + D</span>
        </button>
        <button
          type="button"
          className="mm-ctx-item"
          disabled={isRoot || !node}
          data-testid="mm-ctx-delete-only"
          onClick={() => { onDeleteOnlyCurrent(); onClose(); }}
        >
          <span>仅删除当前主题</span>
        </button>
        <button
          type="button"
          className="mm-ctx-item danger"
          disabled={isRoot}
          data-testid="mm-ctx-delete-all"
          onClick={() => { onDeleteSubtree(); onClose(); }}
        >
          <span>删除当前主题及下级主题</span>
          <span className="mm-ctx-kbd">Delete</span>
        </button>

        <div className="mm-ctx-divider" />

        <button
          type="button"
          className="mm-ctx-item"
          disabled={isRoot || !node?.children.length}
          data-testid="mm-ctx-collapse-children"
          onClick={() => { onToggleCollapseChildren(); onClose(); }}
        >
          <span>{node?.collapsed ? '展开下级主题' : '折叠下级主题'}</span>
          <span className="mm-ctx-kbd">⌘ + .</span>
        </button>
        <button
          type="button"
          className="mm-ctx-item"
          disabled={isRoot}
          data-testid="mm-ctx-collapse-siblings"
          onClick={() => { onToggleCollapseSiblings(); onClose(); }}
        >
          <span>展开/折叠同级主题</span>
          <span className="mm-ctx-kbd">⌘ + ⇧ + .</span>
        </button>
        <button
          type="button"
          className="mm-ctx-item"
          disabled={isRoot}
          data-testid="mm-ctx-drill"
          onClick={() => { onDrillInto(); onClose(); }}
        >
          <span>进入此主题</span>
          <span className="mm-ctx-kbd">⌘ + ]</span>
        </button>
      </div>
    </>
  );
};
