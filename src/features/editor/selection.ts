import type { OutlineNode } from '../../types';
import { findNode } from '../../utils/tree';

export interface FlatRow {
  node: OutlineNode;
}

/** Build the contiguous row-id set between two visible rows (inclusive). */
export function computeRangeSelectionIds(visibleFlat: FlatRow[], fromId: string, toId: string): Set<string> {
  const aIdx = visibleFlat.findIndex((it) => it.node.id === fromId);
  const bIdx = visibleFlat.findIndex((it) => it.node.id === toId);
  if (aIdx < 0 || bIdx < 0) return new Set();
  const lo = Math.min(aIdx, bIdx);
  const hi = Math.max(aIdx, bIdx);
  const set = new Set<string>();
  for (let i = lo; i <= hi; i++) set.add(visibleFlat[i].node.id);
  return set;
}

/** Drop selected descendants whose ancestor is already selected. */
export function pickTopLevelSelected(ordered: OutlineNode[]): OutlineNode[] {
  return ordered.filter((n) => {
    for (const other of ordered) {
      if (other.id !== n.id && findNode(other.children, n.id)) return false;
    }
    return true;
  });
}

/** Compute the next index within bounds by a direction step. */
export function stepIndex(current: number, direction: -1 | 1, length: number): number {
  return Math.max(0, Math.min(length - 1, current + direction));
}
