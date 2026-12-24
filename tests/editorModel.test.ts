import { describe, expect, it } from 'vitest';
import {
  computeRangeSelectionIds,
  pickTopLevelSelected,
  stepIndex,
} from '../src/features/editor/selection';
import { computeDropTarget } from '../src/features/editor/dragTarget';
import { clampImageWidth, reorderImages, removeImage, resizeImage } from '../src/features/editor/imageOps';
import { pushBounded } from '../src/features/app/undoHistory';
import {
  childFolders,
  docsInFolder,
  normalizeRename,
  partitionSidebarDocs,
} from '../src/features/sidebar/sidebarModel';
import { findMatchingNodeIds } from '../src/features/outline/useInDocFind';
import { makeDoc, makeNode } from './factories';
import type { OutlineImage } from '../src/types';

describe('selection helpers', () => {
  const flat = ['a', 'b', 'c', 'd'].map((id) => ({ node: makeNode(id) }));

  it('computes inclusive range selection regardless of direction', () => {
    expect([...computeRangeSelectionIds(flat, 'b', 'd')]).toEqual(['b', 'c', 'd']);
    expect([...computeRangeSelectionIds(flat, 'd', 'b')]).toEqual(['b', 'c', 'd']);
    expect(computeRangeSelectionIds(flat, 'a', 'missing').size).toBe(0);
  });

  it('drops descendants whose ancestor is selected', () => {
    const a = makeNode('a', 'A', [makeNode('a1', 'A1')]);
    const picked = pickTopLevelSelected([a, a.children[0]]);
    expect(picked.map((n) => n.id)).toEqual(['a']);
  });

  it('steps index clamped within bounds', () => {
    expect(stepIndex(0, -1, 3)).toBe(0);
    expect(stepIndex(2, 1, 3)).toBe(2);
    expect(stepIndex(1, 1, 3)).toBe(2);
  });
});

describe('drag target resolution', () => {
  const rows = [
    { id: 'a', rect: { top: 0, left: 100, width: 300, height: 40, bottom: 40 } },
    { id: 'b', rect: { top: 40, left: 100, width: 300, height: 40, bottom: 80 } },
  ];

  it('returns null when no other rows', () => {
    expect(computeDropTarget([rows[0]], 100, 10, 'a')).toBeNull();
  });

  it('picks nearest row and before position near the top', () => {
    const t = computeDropTarget(rows, 110, 10, 'b')!;
    expect(t.targetId).toBe('a');
    expect(t.position).toBe('before');
    expect(t.lineTop).toBe(-1);
  });

  it('picks child when pointer is indented to the right', () => {
    const t = computeDropTarget(rows, 160, 55, 'b')!;
    expect(t.targetId).toBe('a');
    expect(t.position).toBe('child');
  });

  it('picks after position near bottom when not indented', () => {
    const t = computeDropTarget(rows, 110, 78, 'b')!;
    expect(t.targetId).toBe('a');
    expect(t.position).toBe('after');
  });
});

describe('image ops', () => {
  const imgs: OutlineImage[] = [
    { id: 'i1', src: 'a', name: 'a', width: 200 },
    { id: 'i2', src: 'b', name: 'b', width: 300 },
  ];

  it('clamps and resizes image width', () => {
    expect(clampImageWidth(50)).toBe(120);
    expect(clampImageWidth(999)).toBe(720);
    const next = resizeImage(imgs, 'i1', 5000);
    expect(next[0].width).toBe(720);
    expect(next[1]).toBe(imgs[1]);
  });

  it('reorders and removes images', () => {
    expect(reorderImages(imgs, 0, 1)!.map((i) => i.id)).toEqual(['i2', 'i1']);
    expect(reorderImages(imgs, 0, -1)).toBeNull();
    expect(removeImage(imgs, 'i2').map((i) => i.id)).toEqual(['i1']);
  });
});

describe('undo history and sidebar model', () => {
  it('bounds undo stack length', () => {
    let stack: number[] = [];
    for (let i = 0; i < 5; i++) stack = pushBounded(stack, i, 3);
    expect(stack).toEqual([2, 3, 4]);
  });

  it('partitions docs and traverses folders', () => {
    const docs = [
      makeDoc('d1', 'D1'),
      makeDoc('d2', 'D2', { folderId: 'f1' }),
      makeDoc('d3', 'D3', { trashed: true }),
    ];
    const p = partitionSidebarDocs(docs);
    expect(p.trashedDocs.map((d) => d.id)).toEqual(['d3']);
    expect(p.rootDocs.map((d) => d.id)).toEqual(['d1']);
    const folders = [
      { id: 'f1', name: 'F1', parentId: null },
      { id: 'f2', name: 'F2', parentId: 'f1' },
    ];
    expect(childFolders(folders, null).map((f) => f.id)).toEqual(['f1']);
    expect(childFolders(folders, 'f1').map((f) => f.id)).toEqual(['f2']);
    expect(docsInFolder(p.activeDocs, 'f1').map((d) => d.id)).toEqual(['d2']);
    expect(normalizeRename('  ', 'fallback')).toBe('fallback');
    expect(normalizeRename(' ok ', 'fallback')).toBe('ok');
  });
});

describe('in-document find', () => {
  it('matches html text and notes in document order', () => {
    const nodes = [
      makeNode('a', '<b>Hello</b>', [makeNode('a1', 'world', [])]),
      { ...makeNode('b', 'Other'), note: 'hello note' },
    ];
    nodes[0].children[0].html = 'Say hello';
    expect(findMatchingNodeIds(nodes, 'HELLO')).toEqual(['a', 'a1', 'b']);
    expect(findMatchingNodeIds(nodes, '  ')).toEqual([]);
  });
});
