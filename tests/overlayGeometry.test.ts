import { describe, expect, it } from 'vitest';
import {
  badgePosition,
  buildConnectionPaths,
  buildSummaryBraces,
} from '../src/features/mindmap/overlayGeometry';
import type { LayoutBox, RectBounds } from '../src/components/mindmap/layout';
import type { MindmapSummary } from '../src/types';

function box(id: string, overrides: Partial<LayoutBox> = {}): LayoutBox {
  return {
    id,
    isRoot: false,
    depth: 1,
    side: 'right',
    childDir: 'right',
    x: 100,
    y: 100,
    w: 120,
    h: 40,
    parentId: 'ROOT',
    hiddenChildrenCount: 0,
    ...overrides,
  };
}

describe('overlay geometry', () => {
  it('routes connections and drops ones with missing endpoints', () => {
    const boxes = new Map<string, LayoutBox>([
      ['a', box('a', { x: 100, y: 100 })],
      ['b', box('b', { x: 100, y: 200 })],
      ['c', box('c', { x: 400, y: 100, side: 'left' })],
    ]);
    const conns = [
      { id: 'c1', fromId: 'a', toId: 'b' },
      { id: 'c2', fromId: 'a', toId: 'c' },
      { id: 'c3', fromId: 'a', toId: 'missing' },
    ];
    const out = buildConnectionPaths(conns, boxes);
    expect(out.length).toBe(2);
    expect(out[0].d.startsWith('M ')).toBe(true);
    expect(out[0].midX).toBeTypeOf('number');
    expect(out[0].midY).toBeTypeOf('number');
    expect(out[1].conn.id).toBe('c2');
  });

  it('builds summary braces with correct side per family', () => {
    const boxes = new Map<string, LayoutBox>([
      ['a', box('a', { side: 'left' })],
      ['b', box('b', { side: 'right' })],
    ]);
    const rects = new Map<string, RectBounds>([
      ['a', { minX: 0, minY: 0, maxX: 100, maxY: 80 }],
      ['b', { minX: 200, minY: 0, maxX: 300, maxY: 80 }],
    ]);
    const summaries: MindmapSummary[] = [
      { id: 's1', targetNodeId: 'a', text: 'A' },
      { id: 's2', targetNodeId: 'b', text: 'B' },
      { id: 's3', targetNodeId: 'missing', text: 'M' },
    ];
    const mindmap = buildSummaryBraces(summaries, boxes, rects, 'mindmap');
    expect(mindmap.map((s) => s.braceSide)).toEqual(['left', 'right']);
    expect(mindmap[0].d.startsWith('M ')).toBe(true);
    const orgDown = buildSummaryBraces(summaries, boxes, rects, 'org_down');
    expect(orgDown.map((s) => s.braceSide)).toEqual(['down', 'down']);
    const orgUp = buildSummaryBraces(summaries, boxes, rects, 'org_up');
    expect(orgUp.map((s) => s.braceSide)).toEqual(['up', 'up']);
  });

  it('positions badges by child direction', () => {
    expect(badgePosition(box('a', { childDir: 'left', x: 100, y: 50, h: 40 }), 'mindmap'))
      .toEqual({ left: 79, top: 61 });
    expect(badgePosition(box('a', { childDir: 'down', x: 100, y: 50, w: 120, h: 40, depth: 0 }), 'mindmap'))
      .toEqual({ left: 151, top: 94 });
    expect(badgePosition(box('a', { childDir: 'up', x: 100, y: 50, w: 120, h: 40, depth: 1 }), 'org_up'))
      .toEqual({ left: 117, top: 28 });
    expect(badgePosition(box('a', { childDir: 'right', x: 100, y: 50, w: 120, h: 40 }), 'mindmap'))
      .toEqual({ left: 224, top: 61 });
  });
});
