import type {
  MindmapConnection,
  MindmapStructureConfig,
  MindmapSummary,
} from '../../types';
import type { LayoutBox, RectBounds } from '../../components/mindmap/layout';
import { curlyBracePath } from '../../components/mindmap/layout';

export interface RenderedConnection {
  conn: MindmapConnection;
  d: string;
  midX: number;
  midY: number;
}

/** Route each cross-node connection as a cubic/quadratic path between two layout boxes. */
export function buildConnectionPaths(
  connections: MindmapConnection[],
  boxById: Map<string, LayoutBox>
): RenderedConnection[] {
  const out: RenderedConnection[] = [];
  for (const conn of connections) {
    const a = boxById.get(conn.fromId);
    const b = boxById.get(conn.toId);
    if (!a || !b) continue;

    const sameRightSide = a.side === 'right' && b.side === 'right' && Math.abs(a.x - b.x) < 120;
    const sameLeftSide = a.side === 'left' && b.side === 'left' && Math.abs(a.x - b.x) < 120;

    let sx: number;
    let sy: number;
    let ex: number;
    let ey: number;
    let cx: number;
    let cy: number;

    if (sameRightSide) {
      sx = a.x + a.w + 4;
      sy = a.y + a.h / 2;
      ex = b.x + b.w + 8;
      ey = b.y + b.h / 2;
      cx = Math.max(a.x + a.w, b.x + b.w) + Math.min(115, Math.max(66, Math.abs(ey - sy) * 0.42));
      cy = (sy + ey) / 2;
    } else if (sameLeftSide) {
      sx = a.x - 4;
      sy = a.y + a.h / 2;
      ex = b.x - 8;
      ey = b.y + b.h / 2;
      cx = Math.min(a.x, b.x) - Math.min(115, Math.max(66, Math.abs(ey - sy) * 0.42));
      cy = (sy + ey) / 2;
    } else {
      const ax = a.x + a.w / 2;
      const ay = a.y + a.h / 2;
      const bx = b.x + b.w / 2;
      const by = b.y + b.h / 2;
      const dx = bx - ax;
      const dy = by - ay;
      const len = Math.max(1, Math.hypot(dx, dy));
      sx = ax + (dx / len) * Math.min(a.w / 2, len / 3);
      sy = ay + (dy / len) * Math.min(a.h / 2, len / 3);
      ex = bx - (dx / len) * Math.min(b.w / 2 + 6, len / 3);
      ey = by - (dy / len) * Math.min(b.h / 2 + 6, len / 3);
      const bow = Math.min(90, Math.max(38, len * 0.22));
      cx = (sx + ex) / 2 - (dy / len) * bow;
      cy = (sy + ey) / 2 + (dx / len) * bow;
    }

    const midX = 0.25 * sx + 0.5 * cx + 0.25 * ex;
    const midY = 0.25 * sy + 0.5 * cy + 0.25 * ey;
    out.push({ conn, d: `M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}`, midX, midY });
  }
  return out;
}

export interface RenderedSummary {
  sum: MindmapSummary;
  braceSide: 'left' | 'right' | 'up' | 'down';
  d: string;
  labelX: number;
  labelY: number;
}

/** Group summary braces by structure family and node side. */
export function buildSummaryBraces(
  summaries: MindmapSummary[],
  boxById: Map<string, LayoutBox>,
  subtreeBounds: Map<string, RectBounds>,
  family: MindmapStructureConfig['family']
): RenderedSummary[] {
  const out: RenderedSummary[] = [];
  for (const sum of summaries) {
    const box = boxById.get(sum.targetNodeId);
    const rect = subtreeBounds.get(sum.targetNodeId);
    if (!box || !rect) continue;
    const braceSide: 'left' | 'right' | 'up' | 'down' =
      family === 'org_down'
        ? 'down'
        : family === 'org_up'
          ? 'up'
          : box.side === 'left'
            ? 'left'
            : 'right';
    const geom: { d: string; labelX: number; labelY: number } = curlyBracePath(braceSide, rect);
    out.push({ sum, braceSide, d: geom.d, labelX: geom.labelX, labelY: geom.labelY });
  }
  return out;
}

/** Position the stem-mounted badge for a node based on its outgoing child direction. */
export function badgePosition(
  box: Pick<LayoutBox, 'x' | 'y' | 'w' | 'h' | 'depth' | 'childDir'>,
  family: MindmapStructureConfig['family']
): { left: number; top: number } {
  if (box.childDir === 'left') {
    return { left: box.x - 21, top: box.y + box.h / 2 - 9 };
  }
  if (box.childDir === 'down') {
    const cx = box.depth >= 1 && (family === 'org_down' || family === 'tree_right')
      ? box.x + Math.min(26, box.w / 2)
      : box.x + box.w / 2;
    return { left: cx - 9, top: box.y + box.h + 4 };
  }
  if (box.childDir === 'up') {
    const cx = box.depth >= 1 && family === 'org_up'
      ? box.x + Math.min(26, box.w / 2)
      : box.x + box.w / 2;
    return { left: cx - 9, top: box.y - 22 };
  }
  return { left: box.x + box.w + 4, top: box.y + box.h / 2 - 9 };
}
