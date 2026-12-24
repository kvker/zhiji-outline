import { describe, expect, it } from 'vitest';
import { computeMindmapLayout, curlyBracePath } from '../src/components/mindmap/layout';
import { resolveMindmapTheme } from '../src/data/mindmapPresets';
import { makeNode } from './factories';

const palette = resolveMindmapTheme('mogao');
const measured = {
  ROOT: { w: 160, h: 48 },
  n1: { w: 120, h: 38 },
  n2: { w: 120, h: 38 },
};
const children = [makeNode('n1', '第一分支'), makeNode('n2', '第二分支')];

describe('computeMindmapLayout', () => {
  it('左右逻辑图包含根节点与全部子节点，边界覆盖所有盒子', () => {
    const result = computeMindmapLayout(
      '根主题',
      children,
      { family: 'logic_right', nodeShape: 'rounded', lineStyle: 'curve' },
      palette,
      measured
    );
    expect(result.boxes.map((b) => b.id).sort()).toEqual(['ROOT', 'n1', 'n2']);
    expect(result.edges.length).toBeGreaterThanOrEqual(2);
    for (const box of result.boxes) {
      expect(box.x).toBeGreaterThanOrEqual(result.bounds.minX);
      expect(box.x + box.w).toBeLessThanOrEqual(result.bounds.maxX);
      expect(box.y).toBeGreaterThanOrEqual(result.bounds.minY);
      expect(box.y + box.h).toBeLessThanOrEqual(result.bounds.maxY);
    }
  });

  it('折叠的节点不生成子节点盒子', () => {
    const collapsed = [{ ...makeNode('n1', '折叠节点', [makeNode('n1c', '子主题')]), collapsed: true }];
    const result = computeMindmapLayout(
      '根主题',
      collapsed,
      { family: 'logic_right', nodeShape: 'rounded', lineStyle: 'curve' },
      palette,
      measured
    );
    expect(result.boxes.map((b) => b.id).sort()).toEqual(['ROOT', 'n1']);
    expect(result.subtreeBounds.has('n1')).toBe(true);
  });

  it('组织结构图也生成完整布局', () => {
    const result = computeMindmapLayout(
      '根主题',
      children,
      { family: 'org_down', nodeShape: 'rounded', lineStyle: 'poly' },
      palette,
      measured
    );
    expect(result.boxes.filter((b) => b.isRoot)).toHaveLength(1);
    expect(result.boxes).toHaveLength(3);
  });

  it('没有输入节点时仍返回根节点和有限边界', () => {
    const result = computeMindmapLayout(
      '只有根',
      [],
      { family: 'logic_right', nodeShape: 'rounded', lineStyle: 'poly' },
      palette,
      measured
    );
    expect(result.boxes).toHaveLength(1);
    expect(result.boxes[0].isRoot).toBe(true);
    expect(Number.isFinite(result.bounds.minX)).toBe(true);
  });

  it('覆盖所有结构 family 与线型，均返回完整有限的布局', () => {
    const families = [
      'mindmap',
      'logic_right',
      'logic_left',
      'org_down',
      'org_up',
      'timeline',
      'tree_right',
      'tree_left',
    ] as const;
    const lineStyles = ['poly', 'round', 'curve'] as const;
    for (const family of families) {
      for (const lineStyle of lineStyles) {
        const result = computeMindmapLayout(
          '根主题',
          children,
          { family, nodeShape: 'rounded', lineStyle },
          palette,
          measured
        );
        expect(result.boxes.map((b) => b.id).sort()).toEqual(['ROOT', 'n1', 'n2']);
        expect(result.edges.length).toBeGreaterThanOrEqual(2);
        for (const edge of result.edges) expect(edge.d).toMatch(/^M /);
        for (const box of result.boxes) {
          expect(Number.isFinite(box.x)).toBe(true);
          expect(Number.isFinite(box.y)).toBe(true);
          expect(box.x).toBeGreaterThanOrEqual(result.bounds.minX);
          expect(box.y).toBeGreaterThanOrEqual(result.bounds.minY);
          expect(box.x + box.w).toBeLessThanOrEqual(result.bounds.maxX);
          expect(box.y + box.h).toBeLessThanOrEqual(result.bounds.maxY);
        }
      }
    }
  });
});

describe('curlyBracePath', () => {
  it('四个方向都能生成有效路径和标签位置', () => {
    const rect = { minX: -100, minY: -50, maxX: 100, maxY: 50 };
    for (const side of ['left', 'right', 'up', 'down'] as const) {
      const result = curlyBracePath(side, rect);
      expect(result.d).toMatch(/^M /);
      expect(Number.isFinite(result.labelX)).toBe(true);
      expect(Number.isFinite(result.labelY)).toBe(true);
    }
  });
});
