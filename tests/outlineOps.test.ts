// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  applyBatchAction,
  backspaceAtNodeStart,
  deleteNodeInTree,
  duplicateNodeInTree,
  pasteNodesAt,
  pasteNodesIntoOutline,
  pasteSubtreeAt,
  splitNodeAt,
  addChildToNode,
} from '../src/features/outline/outlineOps';
import {
  countSubtreeNodes,
  findNode,
  flattenVisible,
  stripHtml,
} from '../src/utils/tree';
import { makeNode } from './factories';
import type { OutlineNode } from '../src/types';

function tree(): OutlineNode[] {
  return [
    makeNode('a', 'A', [makeNode('a1', 'A1'), makeNode('a2', 'A2')]),
    makeNode('b', 'B'),
  ];
}

describe('splitNodeAt', () => {
  it('outdents an empty indented leaf on Enter', () => {
    const res = splitNodeAt(tree(), 'a1', '', '', false)!;
    expect(res.outdented).toBe(true);
    expect(res.focusNodeId).toBe('a1');
    expect(findNode(res.nodes, 'a1')).toBeTruthy();
  });

  it('inserts a sibling before when at start', () => {
    const res = splitNodeAt(tree(), 'b', '', 'B', true)!;
    expect(res.nodes.map((n) => n.id)).not.toEqual(['a', 'b']);
    expect(res.nodes[res.nodes.length - 1].id).toBe('b');
    expect(res.focusNodeId).not.toBe('b');
  });

  it('splits content into sibling after', () => {
    const res = splitNodeAt(tree(), 'b', 'B', 'rest', false)!;
    const b = findNode(res.nodes, 'b')!;
    expect(b.html).toBe('B');
    expect(res.nodes.length).toBe(3);
    expect(findNode(res.nodes, res.focusNodeId)!.html).toBe('rest');
  });

  it('creates first child when expanded parent caret at end', () => {
    const nodes = [makeNode('a', 'A', [makeNode('a1', 'A1')])];
    const res = splitNodeAt(nodes, 'a', 'A', '', false)!;
    expect(findNode(res.nodes, 'a')!.children.length).toBe(2);
    expect(res.focusNodeId).toBe(findNode(res.nodes, 'a')!.children[0].id);
  });

  it('returns null for unknown node', () => {
    expect(splitNodeAt(tree(), 'zzz', 'a', 'b', false)).toBeNull();
  });
});

describe('pasteNodesIntoOutline', () => {
  const pasted = [makeNode('p1', 'P1', [makeNode('p2', 'P2')])];

  it('replaces an empty leaf row', () => {
    const nodes = [makeNode('a', '')];
    const res = pasteNodesIntoOutline(nodes, 'a', pasted, {
      replaceCurrent: true, beforeHtml: '', afterHtml: '', atStart: false,
    })!;
    expect(res.nodes.map((n) => n.id)).not.toContain('a');
    expect(res.totalCount).toBe(2);
    expect(findNode(res.nodes, res.focusNodeId)!.html).toBe('P2');
  });

  it('splits at caret and appends trailing text as a new row', () => {
    const nodes = [makeNode('a', 'A')];
    const res = pasteNodesIntoOutline(nodes, 'a', pasted, {
      replaceCurrent: false, beforeHtml: 'A', afterHtml: 'tail', atStart: false,
    })!;
    expect(res.focusNodeId).toBeTruthy();
    expect(res.focusOffset).toBe(0);
    const a = findNode(res.nodes, 'a')!;
    expect(a.html).toBe('A');
    expect(res.totalCount).toBe(2);
    const last = res.nodes[res.nodes.length - 1];
    expect(stripHtml(last.html)).toBe('tail');
  });

  it('inserts as first children when parent is expanded and has children', () => {
    const nodes = [makeNode('a', 'A', [makeNode('a1', 'A1')])];
    const res = pasteNodesIntoOutline(nodes, 'a', pasted, {
      replaceCurrent: false, beforeHtml: 'A', afterHtml: '', atStart: false,
    })!;
    const a = findNode(res.nodes, 'a')!;
    expect(a.children[0].html).toBe('P1');
    expect(a.children[0].children[0].id).toBe(res.focusNodeId);
    expect(a.children[0].children[0].html).toBe('P2');
    expect(a.children.some((c) => c.html === 'P1')).toBe(true);
  });

  it('returns null for empty paste or missing target', () => {
    expect(pasteNodesIntoOutline(tree(), 'a', [], { replaceCurrent: true, beforeHtml: '', afterHtml: '', atStart: false })).toBeNull();
    expect(pasteNodesIntoOutline(tree(), 'nope', pasted, { replaceCurrent: true, beforeHtml: '', afterHtml: '', atStart: false })).toBeNull();
  });
});

describe('backspaceAtNodeStart', () => {
  it('removes checkbox on empty checked row first', () => {
    const nodes = [makeNode('a', '')].map((n) => ({ ...n, checked: false }));
    const res = backspaceAtNodeStart(nodes, flattenVisible(nodes, null), 'a')!;
    expect(res.nodes[0].checked).toBeNull();
    expect(res.focusNodeId).toBeUndefined();
  });

  it('resets heading on empty heading row', () => {
    const nodes = [{ ...makeNode('a', ''), heading: 2 as const }];
    const res = backspaceAtNodeStart(nodes, flattenVisible(nodes, null), 'a')!;
    expect(res.nodes[0].heading).toBe(0);
    expect(res.focusNodeId).toBeUndefined();
  });

  it('merges into previous visible row', () => {
    const nodes = [makeNode('a', 'AB'), makeNode('b', 'C')];
    const res = backspaceAtNodeStart(nodes, flattenVisible(nodes, null), 'b')!;
    expect(res.nodes.length).toBe(1);
    expect(res.nodes[0].html).toBe('ABC');
    expect(res.focusNodeId).toBe('a');
    expect(res.focusOffset).toBe(2);
  });

  it('is a no-op for first row and merges into previous visible row otherwise', () => {
    const nodes = [makeNode('a', 'A', [makeNode('a1', 'A1')]), makeNode('b', 'B')];
    const flat = flattenVisible(nodes, null);
    expect(backspaceAtNodeStart(nodes, flat, 'a')).toBeNull();
    const merged = backspaceAtNodeStart(nodes, flat, 'b')!;
    expect(merged.focusNodeId).toBe('a1');
    expect(findNode(merged.nodes, 'a1')!.html).toBe('A1B');
  });
});

describe('batch and tree helpers', () => {
  it('applies todo/highlight/indent/delete batch actions', () => {
    const nodes = [makeNode('a', 'A'), makeNode('b', 'B')];
    const todo = applyBatchAction(nodes, ['a', 'b'], 'todo');
    expect(findNode(todo, 'a')!.checked).toBe(false);
    expect(findNode(todo, 'b')!.checked).toBe(false);
    const hl = applyBatchAction(nodes, ['a'], 'highlight');
    expect(findNode(hl, 'a')!.html).toContain('<mark');
    const deleted = applyBatchAction(nodes, ['a'], 'delete');
    expect(deleted.map((n) => n.id)).toEqual(['b']);
    const allDeleted = applyBatchAction(nodes, ['a', 'b'], 'delete');
    expect(allDeleted.length).toBe(1);
    expect(allDeleted[0].children).toEqual([]);
  });

  it('duplicates and deletes nodes keeping at least one root', () => {
    const nodes = tree();
    const dup = duplicateNodeInTree(nodes, 'b')!;
    expect(dup.nodes.length).toBe(3);
    expect(dup.newId).not.toBe('b');
    expect(duplicateNodeInTree(nodes, 'missing')).toBeNull();

    const only = deleteNodeInTree(tree(), 'a', 'only');
    expect(only.map((n) => n.id)).toEqual(['a1', 'a2', 'b']);
    const empty = deleteNodeInTree([makeNode('a', 'A')], 'a', 'subtree');
    expect(empty.length).toBe(1);
    expect(empty[0].html).toBe('');
  });

  it('pastes subtrees and node lists under targets', () => {
    const nodes = tree();
    const sub = pasteSubtreeAt(nodes, 'b', makeNode('s', 'S', [makeNode('s1', 'S1')]));
    expect(findNode(sub.nodes, 'b')!.children[0].id).toBe(sub.newId);
    expect(countSubtreeNodes(findNode(sub.nodes, sub.newId)!)).toBe(2);

    const list = pasteNodesAt(nodes, 'b', [makeNode('x', 'X'), makeNode('y', 'Y')])!;
    expect(findNode(list.nodes, 'b')!.children.map((c) => c.html)).toEqual(['X', 'Y']);
    expect(list.totalCount).toBe(2);
    expect(pasteNodesAt(nodes, 'b', [])).toBeNull();

    const appended = addChildToNode(nodes, null, makeNode('z', 'Z'));
    expect(appended[appended.length - 1].id).toBe('z');
  });
});
