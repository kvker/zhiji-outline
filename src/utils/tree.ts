import type { OutlineImage, OutlineNode } from '../types';

export function uid(prefix = 'n'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;
}

export function createNode(partial: Partial<OutlineNode> = {}): OutlineNode {
  return {
    id: uid('n'),
    html: '',
    note: '',
    heading: 0,
    collapsed: false,
    checked: null,
    icon: '',
    images: [],
    updatedAt: Date.now(),
    children: [],
    ...partial,
  };
}

export function stripHtml(html: string): string {
  if (!html) return '';
  if (typeof document !== 'undefined') {
    const div = document.createElement('div');
    div.innerHTML = html;
    return (div.textContent || '').replace(/\u200B/g, '');
  }
  return html.replace(/<[^>]+>/g, '');
}

export function countStats(nodes: OutlineNode[]): { topics: number; chars: number } {
  let topics = 0;
  let chars = 0;
  const walk = (list: OutlineNode[]) => {
    for (const n of list) {
      topics += 1;
      chars += stripHtml(n.html).replace(/\s+/g, '').length;
      if (n.note) chars += n.note.replace(/\s+/g, '').length;
      if (n.children.length) walk(n.children);
    }
  };
  walk(nodes);
  return { topics, chars };
}

export function findNode(nodes: OutlineNode[], id: string): OutlineNode | null {
  for (const n of nodes) {
    if (n.id === id) return n;
    const found = findNode(n.children, id);
    if (found) return found;
  }
  return null;
}

export function getNodePath(nodes: OutlineNode[], id: string, trail: OutlineNode[] = []): OutlineNode[] | null {
  for (const n of nodes) {
    const next = [...trail, n];
    if (n.id === id) return next;
    const found = getNodePath(n.children, id, next);
    if (found) return found;
  }
  return null;
}

export function isDescendant(nodes: OutlineNode[], ancestorId: string, candidateId: string): boolean {
  const anc = findNode(nodes, ancestorId);
  if (!anc) return false;
  return Boolean(findNode(anc.children, candidateId));
}

export function findParentAndIndex(
  nodes: OutlineNode[],
  id: string,
  parent: OutlineNode | null = null
): { parent: OutlineNode | null; list: OutlineNode[]; index: number } | null {
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].id === id) return { parent, list: nodes, index: i };
    const found = findParentAndIndex(nodes[i].children, id, nodes[i]);
    if (found) return found;
  }
  return null;
}

export function cloneSubtree(node: OutlineNode, renewIds = true): OutlineNode {
  return {
    ...node,
    id: renewIds ? uid('n') : node.id,
    images: node.images ? node.images.map((img) => ({ ...img, id: renewIds ? uid('img') : img.id })) : [],
    table: node.table ? { rows: node.table.rows.map((r) => [...r]) } : null,
    updatedAt: Date.now(),
    children: node.children.map((c) => cloneSubtree(c, renewIds)),
  };
}

export function cloneTree(nodes: OutlineNode[]): OutlineNode[] {
  return nodes.map((n) => cloneSubtree(n, false));
}

export function updateNode(
  nodes: OutlineNode[],
  id: string,
  updater: (node: OutlineNode) => OutlineNode
): OutlineNode[] {
  let changed = false;
  const next = nodes.map((n) => {
    if (n.id === id) {
      changed = true;
      return updater(n);
    }
    if (n.children.length) {
      const nextChildren = updateNode(n.children, id, updater);
      if (nextChildren !== n.children) {
        changed = true;
        return { ...n, children: nextChildren };
      }
    }
    return n;
  });
  return changed ? next : nodes;
}

export function insertSiblingAfter(nodes: OutlineNode[], targetId: string, newNode: OutlineNode): OutlineNode[] {
  const out: OutlineNode[] = [];
  let inserted = false;
  for (const n of nodes) {
    if (n.id === targetId) {
      out.push(n, newNode);
      inserted = true;
    } else if (n.children.length) {
      const nextChildren = insertSiblingAfter(n.children, targetId, newNode);
      if (nextChildren !== n.children) {
        out.push({ ...n, children: nextChildren });
        inserted = true;
      } else {
        out.push(n);
      }
    } else {
      out.push(n);
    }
  }
  return inserted ? out : nodes;
}

export function insertSiblingBefore(nodes: OutlineNode[], targetId: string, newNode: OutlineNode): OutlineNode[] {
  const out: OutlineNode[] = [];
  let inserted = false;
  for (const n of nodes) {
    if (n.id === targetId) {
      out.push(newNode, n);
      inserted = true;
    } else if (n.children.length) {
      const nextChildren = insertSiblingBefore(n.children, targetId, newNode);
      if (nextChildren !== n.children) {
        out.push({ ...n, children: nextChildren });
        inserted = true;
      } else {
        out.push(n);
      }
    } else {
      out.push(n);
    }
  }
  return inserted ? out : nodes;
}

export function insertFirstChild(nodes: OutlineNode[], parentId: string, newNode: OutlineNode): OutlineNode[] {
  return updateNode(nodes, parentId, (n) => ({
    ...n,
    collapsed: false,
    children: [newNode, ...n.children],
  }));
}

export function appendChild(nodes: OutlineNode[], parentId: string, newNode: OutlineNode): OutlineNode[] {
  return updateNode(nodes, parentId, (n) => ({
    ...n,
    collapsed: false,
    children: [...n.children, newNode],
  }));
}

export function removeNode(nodes: OutlineNode[], id: string): { nodes: OutlineNode[]; removed: OutlineNode | null } {
  let removed: OutlineNode | null = null;
  const walk = (list: OutlineNode[]): OutlineNode[] => {
    const res: OutlineNode[] = [];
    for (const n of list) {
      if (n.id === id) {
        removed = n;
        continue;
      }
      if (n.children.length) {
        const nc = walk(n.children);
        res.push(nc !== n.children ? { ...n, children: nc } : n);
      } else {
        res.push(n);
      }
    }
    return res;
  };
  const next = walk(nodes);
  return { nodes: next, removed };
}

export function indentNode(nodes: OutlineNode[], id: string): OutlineNode[] {
  const loc = findParentAndIndex(nodes, id);
  if (!loc || loc.index === 0) return nodes;
  const prevSibling = loc.list[loc.index - 1];
  const { nodes: without, removed } = removeNode(nodes, id);
  if (!removed) return nodes;
  return appendChild(without, prevSibling.id, removed);
}

export function outdentNode(nodes: OutlineNode[], id: string): OutlineNode[] {
  const loc = findParentAndIndex(nodes, id);
  if (!loc || !loc.parent) return nodes;
  const parentId = loc.parent.id;
  // Also take following siblings as children? Standard Mubu keeps node's own children and moves node after parent.
  const { nodes: without, removed } = removeNode(nodes, id);
  if (!removed) return nodes;
  return insertSiblingAfter(without, parentId, removed);
}

export function moveNodeUp(nodes: OutlineNode[], id: string): OutlineNode[] {
  const walk = (list: OutlineNode[]): OutlineNode[] => {
    const idx = list.findIndex((n) => n.id === id);
    if (idx > 0) {
      const copy = [...list];
      [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
      return copy;
    }
    let changed = false;
    const mapped = list.map((n) => {
      if (!n.children.length) return n;
      const nc = walk(n.children);
      if (nc !== n.children) {
        changed = true;
        return { ...n, children: nc };
      }
      return n;
    });
    return changed ? mapped : list;
  };
  return walk(nodes);
}

export function moveNodeDown(nodes: OutlineNode[], id: string): OutlineNode[] {
  const walk = (list: OutlineNode[]): OutlineNode[] => {
    const idx = list.findIndex((n) => n.id === id);
    if (idx >= 0 && idx < list.length - 1) {
      const copy = [...list];
      [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
      return copy;
    }
    let changed = false;
    const mapped = list.map((n) => {
      if (!n.children.length) return n;
      const nc = walk(n.children);
      if (nc !== n.children) {
        changed = true;
        return { ...n, children: nc };
      }
      return n;
    });
    return changed ? mapped : list;
  };
  return walk(nodes);
}

export function moveNodeToTarget(
  nodes: OutlineNode[],
  dragId: string,
  targetId: string,
  position: 'before' | 'after' | 'child'
): OutlineNode[] {
  if (dragId === targetId || isDescendant(nodes, dragId, targetId)) return nodes;
  const { nodes: without, removed } = removeNode(nodes, dragId);
  if (!removed) return nodes;
  if (position === 'before') return insertSiblingBefore(without, targetId, removed);
  if (position === 'after') return insertSiblingAfter(without, targetId, removed);
  return insertFirstChild(without, targetId, removed);
}

export function setAllCollapsed(nodes: OutlineNode[], collapsed: boolean): OutlineNode[] {
  return nodes.map((n) => ({
    ...n,
    collapsed: n.children.length > 0 ? collapsed : false,
    children: setAllCollapsed(n.children, collapsed),
  }));
}

export function expandAncestorsOf(nodes: OutlineNode[], targetId: string): OutlineNode[] {
  const path = getNodePath(nodes, targetId);
  if (!path || path.length <= 1) return nodes;
  const ancestorIds = new Set(path.slice(0, -1).map((n) => n.id));
  const walk = (list: OutlineNode[]): OutlineNode[] =>
    list.map((n) => ({
      ...n,
      collapsed: ancestorIds.has(n.id) ? false : n.collapsed,
      children: n.children.length ? walk(n.children) : n.children,
    }));
  return walk(nodes);
}

export function flattenVisible(
  nodes: OutlineNode[],
  drilledId: string | null = null
): Array<{ node: OutlineNode; depth: number }> {
  const result: Array<{ node: OutlineNode; depth: number }> = [];
  const startList = drilledId ? findNode(nodes, drilledId)?.children || [] : nodes;
  const walk = (list: OutlineNode[], depth: number) => {
    for (const n of list) {
      result.push({ node: n, depth });
      if (!n.collapsed && n.children.length) {
        walk(n.children, depth + 1);
      }
    }
  };
  walk(startList, 0);
  return result;
}

export function collectAllImages(
  nodes: OutlineNode[]
): Array<{ nodeId: string; nodeTitle: string; image: OutlineImage }> {
  const items: Array<{ nodeId: string; nodeTitle: string; image: OutlineImage }> = [];
  const walk = (list: OutlineNode[]) => {
    for (const n of list) {
      const title = stripHtml(n.html) || '未命名主题';
      if (n.images?.length) {
        for (const img of n.images) {
          items.push({ nodeId: n.id, nodeTitle: title, image: img });
        }
      }
      if (n.children.length) walk(n.children);
    }
  };
  walk(nodes);
  return items;
}

export function countSubtreeNodes(node: OutlineNode): number {
  let count = 1;
  for (const c of node.children) count += countSubtreeNodes(c);
  return count;
}

/**
 * 插入上级主题 (Shift+Tab in Mindmap): wraps `targetId` inside a new parent node at the exact same position.
 */
export function insertParentAbove(
  nodes: OutlineNode[],
  targetId: string,
  newParent: OutlineNode
): OutlineNode[] {
  let replaced = false;
  const walk = (list: OutlineNode[]): OutlineNode[] =>
    list.map((n) => {
      if (n.id === targetId) {
        replaced = true;
        return { ...newParent, collapsed: false, children: [n] };
      }
      if (n.children.length) {
        const nextC = walk(n.children);
        if (nextC !== n.children) return { ...n, children: nextC };
      }
      return n;
    });
  const res = walk(nodes);
  return replaced ? res : nodes;
}

/**
 * 仅删除当前主题: removes `targetId` and promotes all its children into its exact slot.
 */
export function deleteOnlyCurrentNode(nodes: OutlineNode[], targetId: string): OutlineNode[] {
  const walk = (list: OutlineNode[]): OutlineNode[] => {
    const out: OutlineNode[] = [];
    for (const n of list) {
      if (n.id === targetId) {
        out.push(...n.children);
      } else if (n.children.length) {
        out.push({ ...n, children: walk(n.children) });
      } else {
        out.push(n);
      }
    }
    return out;
  };
  return walk(nodes);
}

/**
 * 展开/折叠同级主题 (⌘+⇧+.)
 */
export function toggleSiblingsCollapsed(nodes: OutlineNode[], nodeId: string): OutlineNode[] {
  const loc = findParentAndIndex(nodes, nodeId);
  if (!loc) return nodes;
  const siblingsWithChildren = loc.list.filter((s) => s.children.length > 0);
  if (siblingsWithChildren.length === 0) return nodes;
  const shouldCollapse = siblingsWithChildren.some((s) => !s.collapsed);
  const siblingIds = new Set(siblingsWithChildren.map((s) => s.id));
  const walk = (list: OutlineNode[]): OutlineNode[] =>
    list.map((n) => ({
      ...n,
      collapsed: siblingIds.has(n.id) ? shouldCollapse : n.collapsed,
      children: n.children.length ? walk(n.children) : n.children,
    }));
  return walk(nodes);
}

/**
 * 展开到指定层级 (⌘+⌥+1/2/3): level=1 collapses depth>=0 parents, level=2 shows 2 levels, level=3 shows 3 levels.
 */
export function expandToLevel(nodes: OutlineNode[], level: 1 | 2 | 3): OutlineNode[] {
  const walk = (list: OutlineNode[], depth: number): OutlineNode[] =>
    list.map((n) => ({
      ...n,
      collapsed: n.children.length > 0 ? depth >= level - 1 : false,
      children: n.children.length ? walk(n.children, depth + 1) : n.children,
    }));
  return walk(nodes, 0);
}

/**
 * Replace `targetId` in-place with one or more nodes (used when pasting structured trees into an empty node).
 */
export function replaceNodeWithNodes(
  nodes: OutlineNode[],
  targetId: string,
  replacementNodes: OutlineNode[]
): OutlineNode[] {
  if (replacementNodes.length === 0) return nodes;
  let replaced = false;
  const walk = (list: OutlineNode[]): OutlineNode[] => {
    const out: OutlineNode[] = [];
    for (const n of list) {
      if (n.id === targetId) {
        out.push(...replacementNodes);
        replaced = true;
      } else if (n.children.length) {
        const nextC = walk(n.children);
        out.push(nextC !== n.children ? { ...n, children: nextC } : n);
      } else {
        out.push(n);
      }
    }
    return out;
  };
  const next = walk(nodes);
  return replaced ? next : nodes;
}

/**
 * Insert multiple sibling nodes immediately after `targetId`.
 */
export function insertSiblingsAfter(
  nodes: OutlineNode[],
  targetId: string,
  newNodes: OutlineNode[]
): OutlineNode[] {
  if (newNodes.length === 0) return nodes;
  let inserted = false;
  const walk = (list: OutlineNode[]): OutlineNode[] => {
    const out: OutlineNode[] = [];
    for (const n of list) {
      if (n.id === targetId) {
        out.push(n, ...newNodes);
        inserted = true;
      } else if (n.children.length) {
        const nextC = walk(n.children);
        if (nextC !== n.children) {
          out.push({ ...n, children: nextC });
          inserted = true;
        } else {
          out.push(n);
        }
      } else {
        out.push(n);
      }
    }
    return out;
  };
  const next = walk(nodes);
  return inserted ? next : nodes;
}

/**
 * Insert multiple sibling nodes immediately before `targetId`.
 */
export function insertSiblingsBefore(
  nodes: OutlineNode[],
  targetId: string,
  newNodes: OutlineNode[]
): OutlineNode[] {
  if (newNodes.length === 0) return nodes;
  let inserted = false;
  const walk = (list: OutlineNode[]): OutlineNode[] => {
    const out: OutlineNode[] = [];
    for (const n of list) {
      if (n.id === targetId) {
        out.push(...newNodes, n);
        inserted = true;
      } else if (n.children.length) {
        const nextC = walk(n.children);
        if (nextC !== n.children) {
          out.push({ ...n, children: nextC });
          inserted = true;
        } else {
          out.push(n);
        }
      } else {
        out.push(n);
      }
    }
    return out;
  };
  const next = walk(nodes);
  return inserted ? next : nodes;
}

/**
 * Insert multiple nodes as the first children of `parentId` (uncollapsing `parentId`).
 */
export function insertFirstChildren(
  nodes: OutlineNode[],
  parentId: string,
  newNodes: OutlineNode[]
): OutlineNode[] {
  if (newNodes.length === 0) return nodes;
  return updateNode(nodes, parentId, (n) => ({
    ...n,
    collapsed: false,
    children: [...newNodes, ...n.children],
  }));
}

/**
 * Append multiple nodes to the end of `parentId`'s children (uncollapsing `parentId`).
 */
export function appendChildren(
  nodes: OutlineNode[],
  parentId: string,
  newNodes: OutlineNode[]
): OutlineNode[] {
  if (newNodes.length === 0) return nodes;
  return updateNode(nodes, parentId, (n) => ({
    ...n,
    collapsed: false,
    children: [...n.children, ...newNodes],
  }));
}

/**
 * Return the last node in pre-order traversal of a node list (for placing caret after paste).
 */
export function getLastNodeInTree(nodes: OutlineNode[]): OutlineNode | null {
  if (nodes.length === 0) return null;
  let curr = nodes[nodes.length - 1];
  while (curr.children.length > 0 && !curr.collapsed) {
    curr = curr.children[curr.children.length - 1];
  }
  return curr;
}
