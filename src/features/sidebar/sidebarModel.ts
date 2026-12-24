import type { DocItem, FolderItem } from '../../types';

export interface SidebarPartition {
  activeDocs: DocItem[];
  trashedDocs: DocItem[];
  rootDocs: DocItem[];
}

export function partitionSidebarDocs(docs: DocItem[]): SidebarPartition {
  const activeDocs = docs.filter((d) => !d.trashed);
  const trashedDocs = docs.filter((d) => d.trashed);
  const rootDocs = activeDocs.filter((d) => !d.folderId);
  return { activeDocs, trashedDocs, rootDocs };
}

export function childFolders(folders: FolderItem[], parentId: string | null): FolderItem[] {
  return folders.filter((f) => (f.parentId || null) === parentId);
}

export function docsInFolder(activeDocs: DocItem[], folderId: string): DocItem[] {
  return activeDocs.filter((d) => d.folderId === folderId);
}

/** Validate a rename value, applying a fallback when blank. */
export function normalizeRename(value: string, fallback: string): string {
  return value.trim() || fallback;
}
