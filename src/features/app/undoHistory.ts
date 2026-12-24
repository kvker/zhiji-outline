import type { OutlineNode } from '../../types';

export interface UndoEntry {
  title: string;
  nodes: OutlineNode[];
}

export const HISTORY_LIMIT = 80;

export function pushBounded<T>(stack: T[], entry: T, limit = HISTORY_LIMIT): T[] {
  const next = [...stack, entry];
  if (next.length > limit) next.shift();
  return next;
}
