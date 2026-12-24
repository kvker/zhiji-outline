import { useCallback } from 'react';
import type { DocItem, OutlineNode } from '../../types';
import {
  findNode,
  flattenVisible,
  indentNode,
  moveNodeDown,
  moveNodeToTarget,
  moveNodeUp,
  outdentNode,
  stripHtml,
  toggleSiblingsCollapsed,
  updateNode,
} from '../../utils/tree';
import { expandToLevel } from '../../utils/tree';
import { nodesToMarkdown, triggerDownload } from '../../utils/exportImport';
import {
  applyBatchAction,
  backspaceAtNodeStart,
  deleteNodeInTree,
  duplicateNodeInTree,
  pasteNodesIntoOutline,
  splitNodeAt,
  type BatchAction,
  type PasteContext,
} from './outlineOps';

export type MutateActiveDoc = (
  updater: (doc: DocItem) => DocItem,
  recordUndo?: boolean,
  bumpEpoch?: boolean
) => void;

export type RequestFocus = (nodeId: string, field?: 'text' | 'note', offset?: number) => void;

export interface OutlineActionsParams {
  activeDoc: DocItem;
  drilledId: string | null;
  mutateActiveDoc: MutateActiveDoc;
  requestFocus: RequestFocus;
  showToast: (msg: string) => void;
}

/** Orchestrates outline editing commands (pure ops + undo/focus/toast effects). */
export function useOutlineActions({
  activeDoc,
  drilledId,
  mutateActiveDoc,
  requestFocus,
  showToast,
}: OutlineActionsParams) {
  const onUpdateTitle = useCallback(
    (title: string) => mutateActiveDoc((d) => ({ ...d, title })),
    [mutateActiveDoc]
  );

  const onUpdateNodeHtml = useCallback(
    (nodeId: string, html: string, recordUndo = false) =>
      mutateActiveDoc(
        (d) => ({
          ...d,
          nodes: updateNode(d.nodes, nodeId, (n) => ({ ...n, html, updatedAt: Date.now() })),
        }),
        recordUndo,
        recordUndo
      ),
    [mutateActiveDoc]
  );

  const onPatchNode = useCallback(
    (nodeId: string, patch: Partial<OutlineNode>, recordUndo = false) =>
      mutateActiveDoc(
        (d) => ({
          ...d,
          nodes: updateNode(d.nodes, nodeId, (n) => ({ ...n, ...patch, updatedAt: Date.now() })),
        }),
        recordUndo,
        Boolean(patch.html !== undefined)
      ),
    [mutateActiveDoc]
  );

  const onEnterSplit = useCallback(
    (nodeId: string, beforeHtml: string, afterHtml: string, atStart: boolean) => {
      const result = splitNodeAt(activeDoc.nodes, nodeId, beforeHtml, afterHtml, atStart);
      if (!result) return;
      mutateActiveDoc((d) => ({ ...d, nodes: result.nodes }), true, true);
      requestFocus(result.focusNodeId, 'text', result.outdented ? 0 : undefined);
    },
    [activeDoc.nodes, mutateActiveDoc, requestFocus]
  );

  const onPasteNodes = useCallback(
    (nodeId: string, pastedNodes: OutlineNode[], ctx: PasteContext) => {
      const result = pasteNodesIntoOutline(activeDoc.nodes, nodeId, pastedNodes, ctx);
      if (!result) return;
      mutateActiveDoc((d) => ({ ...d, nodes: result.nodes }), true, true);
      requestFocus(result.focusNodeId, 'text', result.focusOffset);
      showToast(`已粘贴 ${result.totalCount} 条主题（保留层级与格式）`);
    },
    [activeDoc.nodes, mutateActiveDoc, requestFocus, showToast]
  );

  const onBackspaceAtStart = useCallback(
    (nodeId: string) => {
      const flat = flattenVisible(activeDoc.nodes, drilledId);
      const result = backspaceAtNodeStart(activeDoc.nodes, flat, nodeId);
      if (!result) return;
      mutateActiveDoc((d) => ({ ...d, nodes: result.nodes }), true, true);
      requestFocus(result.focusNodeId, 'text', result.focusOffset);
    },
    [activeDoc.nodes, drilledId, mutateActiveDoc, requestFocus]
  );

  const onIndent = useCallback(
    (nodeId: string) => {
      mutateActiveDoc((d) => ({ ...d, nodes: indentNode(d.nodes, nodeId) }), true);
      requestFocus(nodeId, 'text');
    },
    [mutateActiveDoc, requestFocus]
  );

  const onOutdent = useCallback(
    (nodeId: string) => {
      mutateActiveDoc((d) => ({ ...d, nodes: outdentNode(d.nodes, nodeId) }), true);
      requestFocus(nodeId, 'text');
    },
    [mutateActiveDoc, requestFocus]
  );

  const onMoveUp = useCallback(
    (nodeId: string) => {
      mutateActiveDoc((d) => ({ ...d, nodes: moveNodeUp(d.nodes, nodeId) }), true);
      requestFocus(nodeId, 'text');
    },
    [mutateActiveDoc, requestFocus]
  );

  const onMoveDown = useCallback(
    (nodeId: string) => {
      mutateActiveDoc((d) => ({ ...d, nodes: moveNodeDown(d.nodes, nodeId) }), true);
      requestFocus(nodeId, 'text');
    },
    [mutateActiveDoc, requestFocus]
  );

  const onMoveDrag = useCallback(
    (dragId: string, targetId: string, position: 'before' | 'after' | 'child') => {
      mutateActiveDoc(
        (d) => ({ ...d, nodes: moveNodeToTarget(d.nodes, dragId, targetId, position) }),
        true
      );
      showToast('已调整主题顺序');
    },
    [mutateActiveDoc, showToast]
  );

  const onDuplicateNode = useCallback(
    (nodeId: string) => {
      const result = duplicateNodeInTree(activeDoc.nodes, nodeId);
      if (!result) return;
      mutateActiveDoc((d) => ({ ...d, nodes: result.nodes }), true);
      requestFocus(result.newId, 'text');
      showToast('已复制主题');
    },
    [activeDoc.nodes, mutateActiveDoc, requestFocus, showToast]
  );

  const onDeleteOnlyCurrent = useCallback(
    (nodeId: string) => {
      mutateActiveDoc(
        (d) => ({ ...d, nodes: deleteNodeInTree(d.nodes, nodeId, 'only') }),
        true,
        true
      );
      showToast('已删除当前主题并保留下级');
    },
    [mutateActiveDoc, showToast]
  );

  const onDeleteNode = useCallback(
    (nodeId: string) => {
      mutateActiveDoc(
        (d) => ({ ...d, nodes: deleteNodeInTree(d.nodes, nodeId, 'subtree') }),
        true,
        true
      );
      showToast('已删除主题');
    },
    [mutateActiveDoc, showToast]
  );

  const onToggleSiblingsCollapsed = useCallback(
    (nodeId: string) => {
      mutateActiveDoc((d) => ({ ...d, nodes: toggleSiblingsCollapsed(d.nodes, nodeId) }));
    },
    [mutateActiveDoc]
  );

  const onExpandToLevel = useCallback(
    (level: 1 | 2 | 3) => {
      mutateActiveDoc((d) => ({ ...d, nodes: expandToLevel(d.nodes, level) }));
      showToast(`已展开至第 ${level} 级`);
    },
    [mutateActiveDoc, showToast]
  );

  const onBatchAction = useCallback(
    (ids: string[], action: BatchAction) => {
      mutateActiveDoc((d) => ({ ...d, nodes: applyBatchAction(d.nodes, ids, action) }), true, true);
      showToast(`已批量处理 ${ids.length} 条主题`);
    },
    [mutateActiveDoc, showToast]
  );

  const onExportBranch = useCallback(
    (nodeId: string) => {
      const target = findNode(activeDoc.nodes, nodeId);
      if (!target) return;
      const name = (stripHtml(target.html) || '分支').slice(0, 24).replace(/[\\/:*?"<>|]/g, '_');
      triggerDownload(`${name}.md`, nodesToMarkdown([target]), 'text/markdown;charset=utf-8');
      showToast(`已导出分支「${name}.md」`);
    },
    [activeDoc.nodes, showToast]
  );

  const onCopyNodeLink = useCallback(
    (nodeId: string) => {
      const url = `${window.location.origin}${window.location.pathname}#doc=${encodeURIComponent(activeDoc.id)}&node=${encodeURIComponent(nodeId)}`;
      navigator.clipboard?.writeText(url);
      showToast('已复制主题直达链接');
    },
    [activeDoc.id, showToast]
  );

  return {
    onUpdateTitle,
    onUpdateNodeHtml,
    onPatchNode,
    onEnterSplit,
    onPasteNodes,
    onBackspaceAtStart,
    onIndent,
    onOutdent,
    onMoveUp,
    onMoveDown,
    onMoveDrag,
    onDuplicateNode,
    onDeleteOnlyCurrent,
    onDeleteNode,
    onToggleSiblingsCollapsed,
    onExpandToLevel,
    onBatchAction,
    onExportBranch,
    onCopyNodeLink,
  };
}
