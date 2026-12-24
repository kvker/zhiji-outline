import { useCallback } from 'react';
import type {Dispatch, SetStateAction} from 'react';
import type {
  AppState,
  DocItem,
  MindmapConnection,
  MindmapStructureConfig,
  MindmapSummary,
  MindmapThemeId,
  OutlineNode,
} from '../../types';
import {
  resolveMindmapStructure,
  resolveMindmapTheme,
  sameStructure,
} from '../../data/mindmapPresets';
import { createNode, moveNodeToTarget, updateNode } from '../../utils/tree';
import {
  addChildToNode,
  addSiblingToNode,
  deleteNodeInTree,
  duplicateNodeInTree,
  insertParentForNode,
  pasteNodesAt,
  pasteSubtreeAt,
  toggleNodeSiblings,
} from '../outline/outlineOps';
import type { MutateActiveDoc } from '../outline/useOutlineActions';

export interface MindmapActionParams {
  activeDoc: DocItem;
  state: AppState;
  mutateActiveDoc: MutateActiveDoc;
  setState: Dispatch<SetStateAction<AppState>>;
  showToast: (msg: string) => void;
}

/** Orchestrates mindmap document mutations and preference history updates. */
export function useMindmapActions({
  activeDoc,
  state,
  mutateActiveDoc,
  setState,
  showToast,
}: MindmapActionParams) {
  const onChangeStructure = useCallback(
    (structure: MindmapStructureConfig) => {
      mutateActiveDoc((d) => ({ ...d, mindmapStructure: structure }));
      setState((s) => {
        const prev = s.historyStructures || [];
        const next = [structure, ...prev.filter((x) => !sameStructure(x, structure))].slice(0, 8);
        return { ...s, historyStructures: next };
      });
    },
    [mutateActiveDoc, setState]
  );

  const onChangeTheme = useCallback(
    (themeId: MindmapThemeId) => {
      mutateActiveDoc((d) => ({ ...d, mindmapTheme: themeId }));
      setState((s) => {
        const prev = s.historyThemes || [];
        const next = [themeId, ...prev.filter((x) => x !== themeId)].slice(0, 8);
        return { ...s, historyThemes: next };
      });
    },
    [mutateActiveDoc, setState]
  );

  const onChangeCustomBg = useCallback(
    (bg: string) => mutateActiveDoc((d) => ({ ...d, mindmapBg: bg })),
    [mutateActiveDoc]
  );

  const onSaveDefaultStructure = useCallback(() => {
    const curr = resolveMindmapStructure(
      activeDoc.mindmapStructure || state.defaultMindmapStructure,
      activeDoc.mindmapLayout
    );
    setState((s) => ({ ...s, defaultMindmapStructure: curr }));
    showToast('已将当前导图结构设为新建文档默认样式');
  }, [activeDoc, state.defaultMindmapStructure, setState, showToast]);

  const onSaveDefaultTheme = useCallback(() => {
    const curr = resolveMindmapTheme(activeDoc.mindmapTheme || state.defaultMindmapTheme).id;
    setState((s) => ({ ...s, defaultMindmapTheme: curr }));
    showToast('已将当前导图配色设为新建文档默认样式');
  }, [activeDoc, state.defaultMindmapTheme, setState, showToast]);

  const onUpdateTitle = useCallback(
    (title: string) => mutateActiveDoc((d) => ({ ...d, title }), true),
    [mutateActiveDoc]
  );

  const onUpdateNodeHtml = useCallback(
    (nodeId: string, html: string, recordUndo = true) =>
      mutateActiveDoc(
        (d) => ({
          ...d,
          nodes: updateNode(d.nodes, nodeId, (n) => ({ ...n, html, updatedAt: Date.now() })),
        }),
        recordUndo,
        true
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

  const onAddChild = useCallback(
    (parentId: string | null) => {
      const fresh = createNode({ html: '新分支主题' });
      mutateActiveDoc((d) => ({ ...d, nodes: addChildToNode(d.nodes, parentId, fresh) }), true, true);
      return fresh.id;
    },
    [mutateActiveDoc]
  );

  const onAddSibling = useCallback(
    (nodeId: string) => {
      const fresh = createNode({ html: '新同级主题' });
      mutateActiveDoc((d) => ({ ...d, nodes: addSiblingToNode(d.nodes, nodeId, fresh) }), true, true);
      return fresh.id;
    },
    [mutateActiveDoc]
  );

  const onInsertParent = useCallback(
    (nodeId: string) => {
      const freshParent = createNode({ html: '上级主题' });
      mutateActiveDoc(
        (d) => ({ ...d, nodes: insertParentForNode(d.nodes, nodeId, freshParent) }),
        true,
        true
      );
      return freshParent.id;
    },
    [mutateActiveDoc]
  );

  const onDuplicateNode = useCallback(
    (nodeId: string) => {
      const result = duplicateNodeInTree(activeDoc.nodes, nodeId);
      if (!result) return null;
      mutateActiveDoc((d) => ({ ...d, nodes: result.nodes }), true, true);
      showToast('已创建副本');
      return result.newId;
    },
    [activeDoc.nodes, mutateActiveDoc, showToast]
  );

  const onPasteSubtree = useCallback(
    (targetParentId: string | null, subtree: OutlineNode) => {
      let createdId = '';
      mutateActiveDoc(
        (d) => {
          const result = pasteSubtreeAt(d.nodes, targetParentId, subtree);
          createdId = result.newId;
          return { ...d, nodes: result.nodes };
        },
        true,
        true
      );
      return createdId;
    },
    [mutateActiveDoc]
  );

  const onPasteNodes = useCallback(
    (targetParentId: string | null, pastedNodes: OutlineNode[]) => {
      if (pastedNodes.length === 0) return null;
      let lastId: string | null = null;
      let total = 0;
      mutateActiveDoc(
        (d) => {
          const result = pasteNodesAt(d.nodes, targetParentId, pastedNodes);
          if (!result) return d;
          lastId = result.newId;
          total = result.totalCount;
          return { ...d, nodes: result.nodes };
        },
        true,
        true
      );
      showToast(`已粘贴 ${total} 条主题（保留层级与格式）`);
      return lastId;
    },
    [mutateActiveDoc, showToast]
  );

  const onDeleteOnlyCurrent = useCallback(
    (nodeId: string) => {
      mutateActiveDoc((d) => ({ ...d, nodes: deleteNodeInTree(d.nodes, nodeId, 'only') }), true, true);
      showToast('已仅删除当前主题');
    },
    [mutateActiveDoc, showToast]
  );

  const onDeleteNode = useCallback(
    (nodeId: string) => {
      mutateActiveDoc((d) => ({ ...d, nodes: deleteNodeInTree(d.nodes, nodeId, 'subtree') }), true, true);
    },
    [mutateActiveDoc]
  );

  const onToggleSiblingsCollapsed = useCallback(
    (nodeId: string) => {
      mutateActiveDoc((d) => ({ ...d, nodes: toggleNodeSiblings(d.nodes, nodeId) }));
    },
    [mutateActiveDoc]
  );

  const onReparentNode = useCallback(
    (dragId: string, targetParentId: string) => {
      mutateActiveDoc(
        (d) => ({ ...d, nodes: moveNodeToTarget(d.nodes, dragId, targetParentId, 'child') }),
        true,
        true
      );
      showToast('已调整节点归属');
    },
    [mutateActiveDoc, showToast]
  );

  const onUpdateConnections = useCallback(
    (connections: MindmapConnection[]) => mutateActiveDoc((d) => ({ ...d, connections }), true),
    [mutateActiveDoc]
  );

  const onUpdateSummaries = useCallback(
    (summaries: MindmapSummary[]) => mutateActiveDoc((d) => ({ ...d, summaries }), true),
    [mutateActiveDoc]
  );

  return {
    onChangeStructure,
    onChangeTheme,
    onChangeCustomBg,
    onSaveDefaultStructure,
    onSaveDefaultTheme,
    onUpdateTitle,
    onUpdateNodeHtml,
    onPatchNode,
    onAddChild,
    onAddSibling,
    onInsertParent,
    onDuplicateNode,
    onPasteSubtree,
    onPasteNodes,
    onDeleteOnlyCurrent,
    onDeleteNode,
    onToggleSiblingsCollapsed,
    onReparentNode,
    onUpdateConnections,
    onUpdateSummaries,
  };
}
