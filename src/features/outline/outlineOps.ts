import type { OutlineNode } from '../../types';
import {
  appendChild,
  cloneSubtree,
  countSubtreeNodes,
  createNode,
  deleteOnlyCurrentNode,
  findNode,
  findParentAndIndex,
  flattenVisible,
  getLastNodeInTree,
  indentNode,
  insertFirstChild,
  insertFirstChildren,
  insertParentAbove,
  insertSiblingAfter,
  insertSiblingBefore,
  insertSiblingsAfter,
  insertSiblingsBefore,
  outdentNode,
  removeNode,
  replaceNodeWithNodes,
  stripHtml,
  toggleSiblingsCollapsed,
  updateNode,
} from '../../utils/tree';
import { applyWholeNodeFormat } from '../../utils/richText';

export interface SplitResult {
  nodes: OutlineNode[];
  focusNodeId: string;
  outdented: boolean;
}

/** Handle Enter at caret: empty indented leaf outdents, otherwise split/insert a new sibling/child. */
export function splitNodeAt(
  nodes: OutlineNode[],
  nodeId: string,
  beforeHtml: string,
  afterHtml: string,
  atStart: boolean
): SplitResult | null {
  const loc = findParentAndIndex(nodes, nodeId);
  if (!loc) return null;
  const node = loc.list[loc.index];

  if (!stripHtml(beforeHtml) && !stripHtml(afterHtml) && loc.parent && node.children.length === 0) {
    return { nodes: outdentNode(nodes, nodeId), focusNodeId: nodeId, outdented: true };
  }

  const fresh = createNode({ html: atStart ? '' : afterHtml });
  if (atStart) {
    return { nodes: insertSiblingBefore(nodes, nodeId, fresh), focusNodeId: fresh.id, outdented: false };
  }
  let next = updateNode(nodes, nodeId, (n) => ({ ...n, html: beforeHtml, updatedAt: Date.now() }));
  if (!node.collapsed && node.children.length > 0 && !stripHtml(afterHtml)) {
    next = insertFirstChild(next, nodeId, fresh);
  } else {
    next = insertSiblingAfter(next, nodeId, fresh);
  }
  return { nodes: next, focusNodeId: fresh.id, outdented: false };
}

export interface PasteContext {
  replaceCurrent: boolean;
  beforeHtml: string;
  afterHtml: string;
  atStart: boolean;
}

export interface PasteResult {
  nodes: OutlineNode[];
  focusNodeId: string;
  focusOffset?: number;
  totalCount: number;
}

/** Insert pasted outline nodes relative to the caret context of one row. */
export function pasteNodesIntoOutline(
  nodes: OutlineNode[],
  nodeId: string,
  pastedNodes: OutlineNode[],
  ctx: PasteContext
): PasteResult | null {
  if (pastedNodes.length === 0) return null;
  const loc = findParentAndIndex(nodes, nodeId);
  if (!loc) return null;
  const current = loc.list[loc.index];
  const cloned = pastedNodes.map((n) => cloneSubtree(n, true));
  const totalCount = cloned.reduce((acc, n) => acc + countSubtreeNodes(n), 0);

  let focusNodeId = getLastNodeInTree(cloned)?.id || cloned[cloned.length - 1].id;
  let focusOffset: number | undefined;

  if (ctx.replaceCurrent) {
    return { nodes: replaceNodeWithNodes(nodes, nodeId, cloned), focusNodeId, focusOffset, totalCount };
  }

  const beforeText = stripHtml(ctx.beforeHtml).trim();
  const afterText = stripHtml(ctx.afterHtml).trim();
  if (!beforeText && !afterText && current.children.length > 0) {
    const [first, ...rest] = cloned;
    let next = updateNode(nodes, nodeId, (n) => ({
      ...n,
      html: first.html,
      note: first.note || n.note,
      heading: first.heading || n.heading,
      checked: first.checked !== undefined && first.checked !== null ? first.checked : n.checked,
      icon: first.icon || n.icon,
      images: [...(n.images || []), ...(first.images || [])],
      collapsed: false,
      children: [...first.children, ...n.children],
      updatedAt: Date.now(),
    }));
    if (rest.length > 0) {
      next = insertSiblingsAfter(next, nodeId, rest);
      focusNodeId = getLastNodeInTree(rest)?.id || rest[rest.length - 1].id;
    } else {
      focusNodeId =
        first.children.length > 0 ? getLastNodeInTree(first.children)?.id || nodeId : nodeId;
    }
    return { nodes: next, focusNodeId, focusOffset, totalCount };
  }

  if (ctx.atStart) {
    return { nodes: insertSiblingsBefore(nodes, nodeId, cloned), focusNodeId, focusOffset, totalCount };
  }

  let next = updateNode(nodes, nodeId, (n) => ({
    ...n,
    html: ctx.beforeHtml,
    updatedAt: Date.now(),
  }));

  const tailNodes = afterText ? [...cloned, createNode({ html: ctx.afterHtml })] : cloned;
  if (afterText) {
    focusNodeId = tailNodes[tailNodes.length - 1].id;
    focusOffset = 0;
  }

  if (!current.collapsed && current.children.length > 0 && !afterText) {
    next = insertFirstChildren(next, nodeId, tailNodes);
  } else {
    next = insertSiblingsAfter(next, nodeId, tailNodes);
  }
  return { nodes: next, focusNodeId, focusOffset, totalCount };
}

export interface BackspaceResult {
  nodes: OutlineNode[];
  focusNodeId?: string;
  focusOffset?: number;
}

/** Backspace at the beginning of a row: strip checkbox/heading first, else merge into previous sibling. */
export function backspaceAtNodeStart(
  nodes: OutlineNode[],
  visibleFlat: ReturnType<typeof flattenVisible>,
  nodeId: string
): BackspaceResult | null {
  const idx = visibleFlat.findIndex((f) => f.node.id === nodeId);
  const curr = visibleFlat[idx]?.node;
  if (!curr) return null;

  if (curr.checked !== null && curr.checked !== undefined && !stripHtml(curr.html)) {
    return { nodes: updateNode(nodes, nodeId, (n) => ({ ...n, checked: null })) };
  }
  if (curr.heading && !stripHtml(curr.html)) {
    return { nodes: updateNode(nodes, nodeId, (n) => ({ ...n, heading: 0 })) };
  }
  if (idx <= 0) return null;
  if (curr.children.length > 0) return null;

  const prev = visibleFlat[idx - 1].node;
  const prevLen = stripHtml(prev.html).length;
  const mergedHtml = prev.html + curr.html;
  const { nodes: without } = removeNode(nodes, nodeId);
  return {
    nodes: updateNode(without, prev.id, (n) => ({ ...n, html: mergedHtml, updatedAt: Date.now() })),
    focusNodeId: prev.id,
    focusOffset: prevLen,
  };
}

export type BatchAction = 'delete' | 'indent' | 'outdent' | 'todo' | 'highlight';

/** Apply a multi-select batch action to the tree. */
export function applyBatchAction(nodes: OutlineNode[], ids: string[], action: BatchAction): OutlineNode[] {
  let next = nodes;
  if (action === 'delete') {
    for (const id of ids) next = removeNode(next, id).nodes;
    if (next.length === 0) next = [createNode({ html: '' })];
  } else if (action === 'indent') {
    for (const id of ids) next = indentNode(next, id);
  } else if (action === 'outdent') {
    for (const id of [...ids].reverse()) next = outdentNode(next, id);
  } else if (action === 'todo') {
    for (const id of ids) {
      next = updateNode(next, id, (n) => ({
        ...n,
        checked: n.checked === null || n.checked === undefined ? false : null,
      }));
    }
  } else if (action === 'highlight') {
    for (const id of ids) {
      next = updateNode(next, id, (n) => ({
        ...n,
        html: applyWholeNodeFormat(n.html, { type: 'highlight', key: 'yellow' }),
      }));
    }
  }
  return next;
}

/** Duplicate a single node (subtree) as its next sibling. */
export function duplicateNodeInTree(nodes: OutlineNode[], nodeId: string): { nodes: OutlineNode[]; newId: string } | null {
  const target = findNode(nodes, nodeId);
  if (!target) return null;
  const copy = cloneSubtree(target, true);
  return { nodes: insertSiblingAfter(nodes, nodeId, copy), newId: copy.id };
}

/** Delete current node only or whole subtree, keeping at least one empty root node. */
export function deleteNodeInTree(nodes: OutlineNode[], nodeId: string, mode: 'only' | 'subtree'): OutlineNode[] {
  const next = mode === 'only' ? deleteOnlyCurrentNode(nodes, nodeId) : removeNode(nodes, nodeId).nodes;
  return next.length ? next : [createNode({ html: '' })];
}

export function toggleNodeSiblings(nodes: OutlineNode[], nodeId: string): OutlineNode[] {
  return toggleSiblingsCollapsed(nodes, nodeId);
}

export function addChildToNode(nodes: OutlineNode[], parentId: string | null, fresh: OutlineNode): OutlineNode[] {
  return parentId ? appendChild(nodes, parentId, fresh) : [...nodes, fresh];
}

export function addSiblingToNode(nodes: OutlineNode[], nodeId: string, fresh: OutlineNode): OutlineNode[] {
  return insertSiblingAfter(nodes, nodeId, fresh);
}

export function insertParentForNode(nodes: OutlineNode[], nodeId: string, fresh: OutlineNode): OutlineNode[] {
  return insertParentAbove(nodes, nodeId, fresh);
}

export function pasteSubtreeAt(nodes: OutlineNode[], targetParentId: string | null, subtree: OutlineNode): {
  nodes: OutlineNode[];
  newId: string;
} {
  const fresh = cloneSubtree(subtree, true);
  return { nodes: addChildToNode(nodes, targetParentId, fresh), newId: fresh.id };
}

export function pasteNodesAt(nodes: OutlineNode[], targetParentId: string | null, pastedNodes: OutlineNode[]): {
  nodes: OutlineNode[];
  newId: string | null;
  totalCount: number;
} | null {
  if (pastedNodes.length === 0) return null;
  const cloned = pastedNodes.map((n) => cloneSubtree(n, true));
  const totalCount = cloned.reduce((acc, n) => acc + countSubtreeNodes(n), 0);
  const next = pasteClonedNodesAt(nodes, targetParentId, cloned);
  return { nodes: next, newId: cloned[cloned.length - 1].id, totalCount };
}

/** Attach already-cloned nodes under a target parent (or root); deterministic, safe in state updaters. */
export function pasteClonedNodesAt(
  nodes: OutlineNode[],
  targetParentId: string | null,
  cloned: OutlineNode[]
): OutlineNode[] {
  return targetParentId ? insertSiblingsIntoParent(nodes, targetParentId, cloned) : [...nodes, ...cloned];
}

function insertSiblingsIntoParent(nodes: OutlineNode[], parentId: string, children: OutlineNode[]): OutlineNode[] {
  return updateNode(nodes, parentId, (n) => ({
    ...n,
    collapsed: false,
    children: [...n.children, ...children],
  }));
}

export function collapseNode(nodes: OutlineNode[], nodeId: string, collapsed: boolean): OutlineNode[] {
  return updateNode(nodes, nodeId, (n) => ({ ...n, collapsed }));
}
