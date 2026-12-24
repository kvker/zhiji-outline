import { describe, expect, it } from 'vitest';
import { hashContent, mergeStates } from '../src/webdavSync';
import { makeDoc, makeNode, makeState } from './factories';

describe('mergeStates（WebDAV 软合并）', () => {
  it('合并两边各自新增的文档，并保留本地 UI 偏好', () => {
    const local = makeState({ docs: [makeDoc('a', '本地新文档')], allDocsLabel: '本地视图' });
    const remote = makeState({
      docs: [makeDoc('b', '云端新文档')],
      display: { ...local.display, theme: 'dark' },
      allDocsLabel: '云端视图',
    });
    const merged = mergeStates(local, remote);
    expect(merged.docs.map((d) => d.id)).toEqual(['a', 'b']);
    expect(merged.allDocsLabel).toBe('本地视图');
    expect(merged.display.theme).toBe('system');
  });

  it('同 id 且正文相同的文档只保留一份', () => {
    const doc = makeDoc('a', '相同文档');
    const merged = mergeStates(makeState({ docs: [doc] }), makeState({ docs: [{ ...doc }] }));
    expect(merged.docs).toHaveLength(1);
  });

  it('同 id 正文不同时保留两个版本，且结果与合并顺序无关', () => {
    const localDoc = makeDoc('a', '爱与今天', {
      updatedAt: 3000,
      nodes: [makeNode('n1', '本地版本')],
    });
    const remoteDoc = makeDoc('a', '爱与今天', {
      updatedAt: 2000,
      nodes: [makeNode('n1', '云端版本')],
    });
    const local = makeState({ docs: [localDoc] });
    const remote = makeState({ docs: [remoteDoc] });
    const m1 = mergeStates(local, remote);
    const m2 = mergeStates(remote, local);

    expect(m1.docs).toHaveLength(2);
    expect(m1.docs[0].id).toBe('a');
    expect(m1.docs[1].id).toMatch(/^a--[0-9a-f]{8}$/);
    expect(m1.docs.map((d) => d.nodes[0].html).sort()).toEqual(['云端版本', '本地版本']);
    // 内容（除数组顺序外）确定一致：hashContent 会对 docs 按 id 排序
    expect(m1.docs.map((d) => d.id).sort()).toEqual(m2.docs.map((d) => d.id).sort());
    expect(m1.docs.map((d) => d.title).sort()).toEqual(m2.docs.map((d) => d.title).sort());
  });

  it('同名文档按创建时间给后来者追加 --2 / --3 后缀', () => {
    const first = makeDoc('d1', '爱与今天', { createdAt: 100 });
    const second = makeDoc('d2', '爱与今天', { createdAt: 200 });
    const third = makeDoc('d3', '爱与今天', { createdAt: 300 });
    const merged = mergeStates(
      makeState({ docs: [second] }),
      makeState({ docs: [third, first] })
    );
    const byId = Object.fromEntries(merged.docs.map((d) => [d.id, d.title]));
    expect(byId).toEqual({ d1: '爱与今天', d2: '爱与今天--2', d3: '爱与今天--3' });
  });

  it('同名合并是幂等的（再次合并不会继续增加后缀）', () => {
    const local = makeState({ docs: [makeDoc('d2', '爱与今天', { createdAt: 200 })] });
    const remote = makeState({ docs: [makeDoc('d1', '爱与今天', { createdAt: 100 })] });
    const once = mergeStates(local, remote);
    const twice = mergeStates(once, remote);
    expect(twice.docs.map((d) => [d.id, d.title])).toEqual(once.docs.map((d) => [d.id, d.title]));
    expect(twice.docs.map((d) => d.title).sort()).toEqual(['爱与今天', '爱与今天--2']);
  });

  it('deletedDocIds 墓碑阻止已彻底删除的文档从云端回来', () => {
    const local = makeState({ docs: [], deletedDocIds: ['gone'] });
    const remote = makeState({ docs: [makeDoc('gone', '已删除'), makeDoc('keep', '保留')] });
    const merged = mergeStates(local, remote);
    expect(merged.docs.map((d) => d.id)).toEqual(['keep']);
    expect(merged.deletedDocIds).toEqual(['gone']);
  });

  it('过滤旧版今日速记（isDaily / daily_ 前缀）', () => {
    const legacy = makeDoc('daily_2026-12-24', '12 月 24 日，周四');
    const flagged = { ...makeDoc('x', '旧速记'), isDaily: true } as unknown as ReturnType<typeof makeDoc>;
    const merged = mergeStates(makeState({ docs: [legacy, flagged] }), makeState({ docs: [] }));
    expect(merged.docs).toEqual([]);
  });

  it('同 id 的标题/回收站状态以 updatedAt 较新的变体为准', () => {
    const sameBody = [makeNode('same', '同一正文')];
    const local = makeState({
      docs: [makeDoc('a', '改名后', { updatedAt: 5000, nodes: sameBody })],
    });
    const remote = makeState({
      docs: [makeDoc('a', '旧标题', { updatedAt: 1000, trashed: true, nodes: sameBody })],
    });
    const merged = mergeStates(local, remote);
    expect(merged.docs).toHaveLength(1);
    expect(merged.docs[0].title).toBe('改名后');
    expect(merged.docs[0].trashed).toBeUndefined();
  });

  it('文件夹与模板并集，并提供可用的 activeDocId', () => {
    const local = makeState({
      docs: [makeDoc('a', 'A')],
      folders: [{ id: 'f1', name: '工作', parentId: null, collapsed: false }],
      activeDocId: 'a',
    });
    const remote = makeState({
      docs: [makeDoc('b', 'B')],
      folders: [
        { id: 'f1', name: '工作', parentId: null, collapsed: false },
        { id: 'f2', name: '生活', parentId: null, collapsed: false },
      ],
      customTemplates: [
        { id: 't1', title: '模板', categories: ['推荐模板'], nodes: [] },
      ],
      activeDocId: 'b',
    });
    const merged = mergeStates(local, remote);
    expect(merged.folders.map((f) => f.id).sort()).toEqual(['f1', 'f2']);
    expect(merged.customTemplates.map((t) => t.id)).toEqual(['t1']);
    expect(merged.activeDocId).toBe('a');
  });

  it('本地激活文档不存在或已进回收站时改选可用文档', () => {
    const local = makeState({ activeDocId: 'gone', docs: [] });
    const remote = makeState({
      docs: [makeDoc('trashed', '已删', { trashed: true }), makeDoc('live', '可用')],
    });
    const merged = mergeStates(local, remote);
    expect(merged.activeDocId).toBe('live');
  });
});

describe('hashContent', () => {
  it('忽略界面偏好，只随内容变化', async () => {
    const a = makeState({ docs: [makeDoc('a', 'A')], allDocsLabel: '甲' });
    const b = makeState({
      docs: [makeDoc('a', 'A')],
      allDocsLabel: '乙',
      display: { ...a.display, theme: 'dark', fontSize: 'xl' },
    });
    expect(await hashContent(a)).toBe(await hashContent(b));

    const c = makeState({ docs: [makeDoc('a', 'A 改')], allDocsLabel: '甲' });
    expect(await hashContent(a)).not.toBe(await hashContent(c));
  });
});
