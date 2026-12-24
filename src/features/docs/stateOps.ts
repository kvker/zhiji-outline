import { uid } from '../../utils/tree';
import type { AppState, DisplaySettings, DocItem, FeatureSwitches, FolderItem, TemplateItem } from '../../types';

const touch = (doc: DocItem, patch: Partial<DocItem>): DocItem => ({
  ...doc,
  ...patch,
  updatedAt: Date.now(),
});

export function selectDoc(state: AppState, docId: string): AppState {
  return { ...state, activeDocId: docId };
}

export function addDocument(state: AppState, doc: DocItem): AppState {
  return { ...state, docs: [doc, ...state.docs], activeDocId: doc.id };
}

export function renameDoc(state: AppState, docId: string, title: string): AppState {
  return {
    ...state,
    docs: state.docs.map((d) => (d.id === docId ? touch(d, { title }) : d)),
  };
}

export function trashDoc(state: AppState, docId: string): AppState {
  const nextDocs = state.docs.map((d) => (d.id === docId ? touch(d, { trashed: true }) : d));
  const fallback = nextDocs.find((d) => !d.trashed) || nextDocs[0];
  return {
    ...state,
    docs: nextDocs,
    activeDocId: state.activeDocId === docId && fallback ? fallback.id : state.activeDocId,
  };
}

export function trashDocFromTopBar(state: AppState, docId: string): AppState {
  const nextDocs = state.docs.map((d) => (d.id === docId ? touch(d, { trashed: true }) : d));
  const fallback = nextDocs.find((d) => !d.trashed) || nextDocs[0];
  return { ...state, docs: nextDocs, activeDocId: fallback ? fallback.id : state.activeDocId };
}

export function restoreDoc(state: AppState, docId: string): AppState {
  return {
    ...state,
    docs: state.docs.map((d) => (d.id === docId ? touch(d, { trashed: false }) : d)),
  };
}

export function permanentlyDeleteDoc(state: AppState, docId: string): AppState {
  return {
    ...state,
    docs: state.docs.filter((d) => d.id !== docId),
    deletedDocIds: Array.from(new Set([...(state.deletedDocIds || []), docId])),
  };
}

export function moveDocToFolder(state: AppState, docId: string, folderId: string | null): AppState {
  return {
    ...state,
    docs: state.docs.map((d) => (d.id === docId ? touch(d, { folderId }) : d)),
    folders: folderId ? expandFolder(state.folders, folderId) : state.folders,
  };
}

export function createFolderId(): string {
  return uid('folder');
}

export function expandFolder(folders: FolderItem[], folderId: string): FolderItem[] {
  return folders.map((f) => (f.id === folderId ? { ...f, collapsed: false } : f));
}

export function createFolder(
  state: AppState,
  parentId: string | null = null,
  name = '未命名文件夹',
  id: string = uid('folder')
): {
  state: AppState;
  folder: FolderItem;
} {
  const folder: FolderItem = { id, name, parentId, collapsed: false };
  return {
    folder,
    state: {
      ...state,
      sidebarFilter: 'all',
      folders: [...state.folders.map((f) => (f.id === parentId ? { ...f, collapsed: false } : f)), folder],
    },
  };
}

export function renameFolder(state: AppState, folderId: string, name: string): AppState {
  return {
    ...state,
    folders: state.folders.map((f) => (f.id === folderId ? { ...f, name } : f)),
  };
}

export function renameAllDocs(state: AppState, name: string): AppState {
  return { ...state, allDocsLabel: name.trim() || '全部文档' };
}

export function deleteFolder(state: AppState, folderId: string): AppState {
  const target = state.folders.find((f) => f.id === folderId);
  const fallbackParent = target?.parentId || null;
  return {
    ...state,
    folders: state.folders
      .filter((f) => f.id !== folderId)
      .map((f) => (f.parentId === folderId ? { ...f, parentId: fallbackParent } : f)),
    docs: state.docs.map((d) => (d.folderId === folderId ? { ...d, folderId: fallbackParent } : d)),
  };
}

export function toggleFolder(state: AppState, folderId: string): AppState {
  return {
    ...state,
    folders: state.folders.map((f) => (f.id === folderId ? { ...f, collapsed: !f.collapsed } : f)),
  };
}

export function setDisplay(state: AppState, patch: Partial<DisplaySettings>): AppState {
  return { ...state, display: { ...state.display, ...patch } };
}

export function setFeatures(state: AppState, patch: Partial<FeatureSwitches>): AppState {
  return { ...state, features: { ...state.features, ...patch } };
}

export function setTheme(state: AppState, theme: DisplaySettings['theme']): AppState {
  return { ...state, display: { ...state.display, theme } };
}

export function addCustomTemplate(state: AppState, tpl: TemplateItem): AppState {
  return { ...state, customTemplates: [tpl, ...state.customTemplates] };
}

export function removeCustomTemplate(state: AppState, tplId: string): AppState {
  return { ...state, customTemplates: state.customTemplates.filter((t) => t.id !== tplId) };
}

/** Rename the "all docs" label plus optional fallback update on imported documents. */
export function updateActiveDoc(state: AppState, updater: (doc: DocItem) => DocItem): AppState {
  const idx = state.docs.findIndex((d) => d.id === state.activeDocId);
  if (idx === -1) return state;
  const curr = state.docs[idx];
  const updated = updater(curr);
  if (updated === curr) return state;
  const nextDocs = [...state.docs];
  nextDocs[idx] = { ...updated, updatedAt: Date.now() };
  return { ...state, docs: nextDocs };
}
