import { describe, expect, it } from 'vitest';
import {
  appendChild,
  countStats,
  findNode,
  findParentAndIndex,
  flattenVisible,
  getNodePath,
  indentNode,
  insertFirstChild,
  insertParentAbove,
  insertSiblingAfter,
  moveNodeDown,
  moveNodeUp,
  outdentNode,
  removeNode,
  setAllCollapsed,
  stripHtml,
  updateNode,
} from '../src/utils/tree';
import { makeNode } from './factories';

function sample() {
  return [
    makeNode('a', 'A', [makeNode('a1', 'A1'), makeNode('a2', 'A2')]),
    makeNode('b', 'B'),
    makeNode('c', 'C'),
  ];
}

describe('tree 纯原子操作', () => {
  it('stripHtml 去除标签并保留文字', () => {
    expect(stripHtml('<b>你好</b><i>世界</i>')).toBe('你好世界');
    expect(stripHtml('')).toBe('');
  });

  it('findNode / getNodePath / findParentAndIndex 定位节点', () => {
    const nodes = sample();
    expect(findNode(nodes, 'a2')?.html).toBe('A2');
    expect(getNodePath(nodes, 'a2')?.map((n) => n.id)).toEqual(['a', 'a2']);
    const loc = findParentAndIndex(nodes, 'a2');
    expect(loc?.parent?.id).toBe('a');
    expect(loc?.index).toBe(1);
  });

  it('updateNode 不可变更新指定节点', () => {
    const nodes = sample();
    const next = updateNode(nodes, 'a1', (n) => ({ ...n, html: '改' }));
    expect(next).not.toBe(nodes);
    expect(findNode(next, 'a1')?.html).toBe('改');
    expect(findNode(nodes, 'a1')?.html).toBe('A1');
  });

  it('insertSiblingAfter / insertFirstChild / appendChild 插入节点', () => {
    let nodes = sample();
    nodes = insertSiblingAfter(nodes, 'a', makeNode('x', 'X'));
    expect(nodes.map((n) => n.id)).toEqual(['a', 'x', 'b', 'c']);

    nodes = insertFirstChild(sample(), 'a', makeNode('first', 'F'));
    expect(findNode(nodes, 'a')?.children.map((n) => n.id)).toEqual(['first', 'a1', 'a2']);

    nodes = appendChild(sample(), 'a', makeNode('last', 'L'));
    expect(findNode(nodes, 'a')?.children.map((n) => n.id)).toEqual(['a1', 'a2', 'last']);
  });

  it('indentNode / outdentNode 调整层级', () => {
    const indented = indentNode(sample(), 'b');
    expect(indented.map((n) => n.id)).toEqual(['a', 'c']);
    expect(findNode(indented, 'a')?.children.map((n) => n.id)).toEqual(['a1', 'a2', 'b']);

    const outdented = outdentNode(indented, 'a1');
    expect(outdented.map((n) => n.id)).toEqual(['a', 'a1', 'c']);
  });

  it('moveNodeUp / moveNodeDown 调整同级顺序', () => {
    expect(moveNodeUp(sample(), 'b').map((n) => n.id)).toEqual(['b', 'a', 'c']);
    expect(moveNodeDown(sample(), 'b').map((n) => n.id)).toEqual(['a', 'c', 'b']);
  });

  it('removeNode 返回新树和被移除节点', () => {
    const { nodes, removed } = removeNode(sample(), 'a2');
    expect(removed?.id).toBe('a2');
    expect(findNode(nodes, 'a2')).toBeNull();
  });

  it('setAllCollapsed / flattenVisible 折叠展开', () => {
    const collapsed = setAllCollapsed(sample(), true);
    expect(flattenVisible(collapsed).map((it) => it.node.id)).toEqual(['a', 'b', 'c']);
    const expanded = setAllCollapsed(collapsed, false);
    expect(flattenVisible(expanded).map((it) => it.node.id)).toEqual(['a', 'a1', 'a2', 'b', 'c']);
  });

  it('insertParentAbove 插入父节点', () => {
    const next = insertParentAbove(sample(), 'b', makeNode('p', 'P'));
    expect(getNodePath(next, 'b')?.map((n) => n.id)).toEqual(['p', 'b']);
    expect(next.map((n) => n.id)).toEqual(['a', 'p', 'c']);
  });

  it('countStats 统计主题数与字数（含备注）', () => {
    const nodes = [
      { ...makeNode('a', '<b>你好</b>'), note: '备注' },
      makeNode('b', '世界'),
    ];
    expect(countStats(nodes)).toEqual({ topics: 2, chars: 6 });
  });
});
