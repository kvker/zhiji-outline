import { describe, expect, it } from 'vitest';
import {
  createDocument,
  createDocumentFromTemplate,
  createImportedDocument,
  createTemplateFromDocument,
  duplicateDocument,
} from '../src/features/docs/documents';
import {
  addDocument,
  addCustomTemplate,
  createFolder,
  createFolderId,
  deleteFolder,
  moveDocToFolder,
  permanentlyDeleteDoc,
  removeCustomTemplate,
  renameAllDocs,
  renameDoc,
  renameFolder,
  restoreDoc,
  selectDoc,
  setDisplay,
  setFeatures,
  setTheme,
  toggleFolder,
  trashDoc,
  updateActiveDoc,
} from '../src/features/docs/stateOps';
import { makeDoc, makeNode, makeState } from './factories';

describe('documents factory', () => {
  it('creates a blank document with app defaults', () => {
    const doc = createDocument({ folderId: 'f1', state: { defaultMindmapTheme: 'mogao' } });
    expect(doc.folderId).toBe('f1');
    expect(doc.title).toBe('无标题文档');
    expect(doc.nodes.length).toBe(1);
    expect(doc.mindmapTheme).toBe('mogao');
    expect(doc.connections).toEqual([]);
  });

  it('uses provided nodes and title', () => {
    const nodes = [makeNode('n1', 'Hello')];
    const doc = createDocument({ title: 'T', nodes });
    expect(doc.title).toBe('T');
    expect(doc.nodes).toBe(nodes);
  });

  it('creates imported docs with legacy layout/theme', () => {
    const doc = createImportedDocument('T', [makeNode('n1', 'A')], 'f1');
    expect(doc.mindmapLayout).toBe('balanced');
    expect(doc.mindmapTheme).toBe('classic');
    expect(doc.folderId).toBe('f1');
  });

  it('builds documents from templates with deep-cloned nodes', () => {
    const tpl = { id: 't1', title: 'Tpl', categories: ['推荐模板' as const], nodes: [makeNode('a', 'A', [makeNode('a1', 'A1')])] };
    const doc = createDocumentFromTemplate(tpl, 'f2');
    expect(doc.title).toBe('Tpl');
    expect(doc.folderId).toBe('f2');
    expect(doc.nodes[0]).not.toBe(tpl.nodes[0]);
    expect(doc.nodes[0].id).not.toBe('a');
    const backTpl = createTemplateFromDocument(doc);
    expect(backTpl.isCustom).toBe(true);
    expect(backTpl.title).toBe('Tpl');
    expect(backTpl.nodes[0].id).not.toBe(doc.nodes[0].id);
  });

  it('duplicates a document with new ids and clean history', () => {
    const src = makeDoc('d1', 'Doc', { nodes: [makeNode('n1', 'N1')], attachments: [{ id: 'att1', name: 'a.md', content: 'x', size: 1, updatedAt: 1, mimeType: 'text/markdown' }], snapshots: [{ id: 's', createdAt: 1, label: 'l', title: 't', nodes: [] }] });
    const copy = duplicateDocument(src);
    expect(copy.id).not.toBe('d1');
    expect(copy.title).toBe('Doc 副本');
    expect(copy.nodes[0].id).not.toBe('n1');
    expect(copy.attachments[0].id).not.toBe('att1');
    expect(copy.snapshots).toEqual([]);
  });
});

describe('state operations', () => {
  const base = () => {
    const s = makeState({
      docs: [makeDoc('d1', 'Doc1'), makeDoc('d2', 'Doc2')],
      folders: [{ id: 'f1', name: 'F1', parentId: null, collapsed: true }, { id: 'f2', name: 'F2', parentId: 'f1', collapsed: true }],
    });
    return s;
  };

  it('selects, adds, renames, trashes and restores docs', () => {
    let s = base();
    s = selectDoc(s, 'd2');
    expect(s.activeDocId).toBe('d2');
    const doc = createDocument({ title: 'New' });
    s = addDocument(s, doc);
    expect(s.docs[0].id).toBe(doc.id);
    expect(s.activeDocId).toBe(doc.id);
    s = renameDoc(s, 'd1', 'Renamed');
    expect(s.docs.find((d) => d.id === 'd1')!.title).toBe('Renamed');
    s = trashDoc(s, 'd1');
    expect(s.docs.find((d) => d.id === 'd1')!.trashed).toBe(true);
    s = restoreDoc(s, 'd1');
    expect(s.docs.find((d) => d.id === 'd1')!.trashed).toBe(false);
  });

  it('moves active doc when trashing it and permanently deletes with tombstones', () => {
    let s = selectDoc(base(), 'd1');
    s = trashDoc(s, 'd1');
    expect(s.activeDocId).toBe('d2');
    s = permanentlyDeleteDoc(s, 'd1');
    expect(s.docs.some((d) => d.id === 'd1')).toBe(false);
    expect(s.deletedDocIds).toEqual(['d1']);
  });

  it('manages folders, docs moving and labels', () => {
    let s = base();
    const folderId = createFolderId();
    expect(folderId.startsWith('folder_')).toBe(true);
    const created = createFolder(s, 'f1', '未命名文件夹', folderId);
    expect(created.folder.id).toBe(folderId);
    s = created.state;
    expect(s.folders.find((f) => f.id === created.folder.id)!.parentId).toBe('f1');
    expect(s.folders.find((f) => f.id === 'f1')!.collapsed).toBe(false);
    s = renameFolder(s, 'f2', 'Renamed');
    expect(s.folders.find((f) => f.id === 'f2')!.name).toBe('Renamed');
    s = toggleFolder(s, 'f2');
    expect(s.folders.find((f) => f.id === 'f2')!.collapsed).toBe(false);
    s = moveDocToFolder(s, 'd1', 'f2');
    expect(s.docs.find((d) => d.id === 'd1')!.folderId).toBe('f2');
    s = deleteFolder(s, 'f1');
    expect(s.folders.some((f) => f.id === 'f1')).toBe(false);
    expect(s.folders.find((f) => f.id === 'f2')!.parentId).toBeNull();
    s = renameAllDocs(s, '  My Docs  ');
    expect(s.allDocsLabel).toBe('My Docs');
    s = renameAllDocs(s, '   ');
    expect(s.allDocsLabel).toBe('全部文档');
  });

  it('updates display/features/theme and templates', () => {
    let s = base();
    s = setDisplay(s, { theme: 'dark', fontSize: 'lg' });
    expect(s.display.theme).toBe('dark');
    expect(s.display.fontSize).toBe('lg');
    s = setFeatures(s, { showToc: false });
    expect(s.features.showToc).toBe(false);
    s = setTheme(s, 'light');
    expect(s.display.theme).toBe('light');
    const tpl = { id: 't1', title: 'T', categories: ['推荐模板' as const], nodes: [] };
    s = addCustomTemplate(s, tpl);
    expect(s.customTemplates.length).toBe(1);
    s = removeCustomTemplate(s, 't1');
    expect(s.customTemplates.length).toBe(0);
  });

  it('updates only the active doc via updateActiveDoc', () => {
    let s = base();
    s = selectDoc(s, 'd1');
    const next = updateActiveDoc(s, (d) => ({ ...d, title: 'Changed' }));
    expect(next.docs.find((d) => d.id === 'd1')!.title).toBe('Changed');
    expect(next.docs.find((d) => d.id === 'd2')!.title).toBe('Doc2');
    const same = updateActiveDoc(s, (d) => d);
    expect(same).toBe(s);
  });
});
