import { useCallback, useEffect, useState } from 'react';
import type { DocItem, OutlineNode } from '../../types';
import {
  parseClipboardToOutline,
  serializeNodesToClipboard,
} from '../../utils/clipboardPaste';
import { cloneSubtree, createNode, findNode } from '../../utils/tree';

export interface MindmapClipboardParams {
  doc: DocItem;
  drilledId: string | null;
  selectedId: string;
  setSelectedId: (id: string) => void;
  editingBlocked: boolean;
  onDeleteNode: (nodeId: string) => void;
  onPasteSubtree: (targetParentId: string | null, subtree: OutlineNode) => string;
  onPasteNodes: (targetParentId: string | null, nodes: OutlineNode[]) => string | null;
  onToast: (msg: string) => void;
}

/** Mindmap node copy/cut/paste with system clipboard integration and paste listener. */
export function useMindmapClipboard({
  doc,
  drilledId,
  selectedId,
  setSelectedId,
  editingBlocked,
  onDeleteNode,
  onPasteSubtree,
  onPasteNodes,
  onToast,
}: MindmapClipboardParams) {
  const [clipboardNode, setClipboardNode] = useState<OutlineNode | null>(null);

  const handleCopySelected = useCallback(
    (targetId = selectedId) => {
      if (targetId === 'ROOT') return;
      const n = findNode(doc.nodes, targetId);
      if (!n) return;
      setClipboardNode(cloneSubtree(n, true));
      writeNodeToSystemClipboard(n);
      onToast('已复制主题');
    },
    [doc.nodes, onToast, selectedId]
  );

  const handleCutSelected = useCallback(
    (targetId = selectedId) => {
      if (targetId === 'ROOT') return;
      const n = findNode(doc.nodes, targetId);
      if (!n) return;
      setClipboardNode(cloneSubtree(n, true));
      writeNodeToSystemClipboard(n);
      onDeleteNode(targetId);
      setSelectedId('ROOT');
      onToast('已剪切主题');
    },
    [doc.nodes, onDeleteNode, onToast, selectedId, setSelectedId]
  );

  const handlePasteToSelected = useCallback(
    (targetId = selectedId) => {
      if (!clipboardNode) return;
      const newId = onPasteSubtree(targetId === 'ROOT' ? drilledId : targetId, clipboardNode);
      setSelectedId(newId);
      onToast('已粘贴主题');
    },
    [clipboardNode, drilledId, onPasteSubtree, onToast, selectedId, setSelectedId]
  );

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (editingBlocked) return;
      const targetEl = e.target as HTMLElement | null;
      const tag = targetEl?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || targetEl?.isContentEditable) return;

      const parsed = parseClipboardToOutline(e.clipboardData);
      const targetParentId = selectedId === 'ROOT' ? drilledId : selectedId;

      if (parsed?.kind === 'nodes' && parsed.nodes.length > 0) {
        e.preventDefault();
        const lastId = onPasteNodes(targetParentId, parsed.nodes);
        if (lastId) setSelectedId(lastId);
        return;
      }
      if (parsed?.kind === 'inline' && parsed.html) {
        e.preventDefault();
        const single = createNode({ html: parsed.html });
        const lastId = onPasteNodes(targetParentId, [single]);
        if (lastId) setSelectedId(lastId);
        return;
      }
      if (clipboardNode) {
        e.preventDefault();
        const newId = onPasteSubtree(targetParentId, clipboardNode);
        setSelectedId(newId);
        onToast('已粘贴主题');
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [editingBlocked, selectedId, drilledId, clipboardNode, onPasteNodes, onPasteSubtree, onToast, setSelectedId]);

  return {
    clipboardNode,
    handleCopySelected,
    handleCutSelected,
    handlePasteToSelected,
    writeNodeToSystemClipboard,
  };
}

/** Write a node tree as rich HTML + plain text to the OS clipboard (best-effort). */
export function writeNodeToSystemClipboard(node: OutlineNode): void {
  const { html, plain } = serializeNodesToClipboard([node]);
  try {
    if (navigator.clipboard && typeof ClipboardItem !== 'undefined' && navigator.clipboard.write) {
      const item = new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plain], { type: 'text/plain' }),
      });
      navigator.clipboard.write([item]).catch(() => {
        navigator.clipboard.writeText?.(plain).catch(() => {});
      });
    } else {
      navigator.clipboard?.writeText?.(plain).catch(() => {});
    }
  } catch {
    // Fallback to in-app clipboardNode state
  }
}
