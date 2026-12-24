import type { DragTarget } from '../../types';

export interface DragRowRect {
  id: string;
  rect: { top: number; left: number; width: number; height: number; bottom: number };
}

/** Pick the nearest row to pointer Y (excluding the dragged row) and resolve drop position. */
export function computeDropTarget(
  rows: DragRowRect[],
  clientX: number,
  clientY: number,
  dragId: string
): DragTarget | null {
  const entries = rows
    .filter((r) => r.id !== dragId)
    .slice()
    .sort((a, b) => a.rect.top - b.rect.top);
  if (!entries.length) return null;

  let chosen = entries[0];
  let minDist = Infinity;
  for (const item of entries) {
    const mid = item.rect.top + item.rect.height / 2;
    const dist = Math.abs(clientY - mid);
    if (dist < minDist) {
      minDist = dist;
      chosen = item;
    }
  }

  const { rect, id } = chosen;
  const relY = (clientY - rect.top) / Math.max(1, rect.height);
  const indentRight = clientX > rect.left + 44;

  let position: 'before' | 'after' | 'child';
  if (relY < 0.3) {
    position = 'before';
  } else if (relY > 0.72) {
    position = indentRight ? 'child' : 'after';
  } else {
    position = indentRight ? 'child' : relY < 0.5 ? 'before' : 'after';
  }

  const lineTop = position === 'before' ? rect.top - 1 : rect.bottom + 1;
  const lineLeft = position === 'child' ? rect.left + 28 : rect.left;
  const lineWidth = Math.max(160, rect.width - (position === 'child' ? 28 : 0));
  return { targetId: id, position, depth: 0, lineTop, lineLeft, lineWidth };
}
