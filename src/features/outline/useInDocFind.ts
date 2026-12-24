import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { DocItem, OutlineNode } from '../../types';
import { expandAncestorsOf, stripHtml } from '../../utils/tree';

/** Pure: collect node ids in doc order whose text or note matches query. */
export function findMatchingNodeIds(nodes: OutlineNode[], query: string): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const hits: string[] = [];
  const walk = (list: OutlineNode[]) => {
    for (const n of list) {
      if (stripHtml(n.html).toLowerCase().includes(q) || (n.note || '').toLowerCase().includes(q)) {
        hits.push(n.id);
      }
      if (n.children.length) walk(n.children);
    }
  };
  walk(nodes);
  return hits;
}

export interface InDocFindParams {
  activeDoc: DocItem;
  mutateActiveDoc: (updater: (doc: DocItem) => DocItem) => void;
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  setActiveTocNodeId: (id: string | null) => void;
}

export function useInDocFind({ activeDoc, mutateActiveDoc, scrollContainerRef, setActiveTocNodeId }: InDocFindParams) {
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findHitIdx, setFindHitIdx] = useState(0);
  const tocScrollLockUntil = useRef<number>(0);

  const findMatches = useMemo(
    () => findMatchingNodeIds(activeDoc.nodes, findQuery),
    [activeDoc.nodes, findQuery]
  );

  const jumpToNode = useCallback(
    (nodeId: string) => {
      tocScrollLockUntil.current = Date.now() + 700;
      setActiveTocNodeId(nodeId);
      mutateActiveDoc((d) => ({ ...d, nodes: expandAncestorsOf(d.nodes, nodeId) }));
      requestAnimationFrame(() => {
        const el = scrollContainerRef.current?.querySelector(`[data-row-id="${CSS.escape(nodeId)}"]`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    },
    [mutateActiveDoc, scrollContainerRef, setActiveTocNodeId]
  );

  useEffect(() => {
    if (findMatches.length > 0) {
      setFindHitIdx(0);
      jumpToNode(findMatches[0]);
    }
  }, [findMatches, jumpToNode]);

  return {
    findOpen,
    setFindOpen,
    findQuery,
    setFindQuery,
    findHitIdx,
    setFindHitIdx,
    findMatches,
    jumpToNode,
    tocScrollLockUntil,
  };
}
