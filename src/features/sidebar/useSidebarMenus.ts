import { useCallback, useEffect, useState } from 'react';
import type { MouseEvent } from 'react';
import type { DocItem, FolderItem } from '../../types';
import { normalizeRename } from './sidebarModel';

type Point = { x: number; y: number };

export interface SidebarMenusParams {
  allDocsLabel: string;
  docs: DocItem[];
  folders: FolderItem[];
  onSelectFilter: (f: 'all' | 'trash') => void;
  onCreateFolder: (parentId?: string | null) => string;
  onRenameDoc: (docId: string, newTitle: string) => void;
  onRenameFolder: (folderId: string, name: string) => void;
  onRenameAllDocs: (name: string) => void;
  onExpandAll?: () => void;
}

/** All popover menus + inline rename state for the sidebar. */
export function useSidebarMenus({
  allDocsLabel,
  docs,
  folders,
  onSelectFilter,
  onCreateFolder,
  onRenameDoc,
  onRenameFolder,
  onRenameAllDocs,
  onExpandAll,
}: SidebarMenusParams) {
  const [allDocsMenu, setAllDocsMenu] = useState<Point | null>(null);
  const [renamingAllDocs, setRenamingAllDocs] = useState(false);
  const [allDocsVal, setAllDocsVal] = useState(allDocsLabel);
  const [createMenu, setCreateMenu] = useState<{ folderId: string | null } & Point | null>(null);
  const [importSubOpen, setImportSubOpen] = useState(false);
  const [themeMenu, setThemeMenu] = useState<Point | null>(null);

  const [menuDoc, setMenuDoc] = useState<{ id: string } & Point | null>(null);
  const [moveSubOpen, setMoveSubOpen] = useState(false);
  const [menuFolder, setMenuFolder] = useState<{ id: string } & Point | null>(null);

  const [renamingDocId, setRenamingDocId] = useState<string | null>(null);
  const [renameDocVal, setRenameDocVal] = useState('');
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renameFolderVal, setRenameFolderVal] = useState('');

  // Keep the "all docs" input in sync when label changes while not editing.
  useEffect(() => {
    if (!renamingAllDocs) setAllDocsVal(allDocsLabel);
  }, [allDocsLabel, renamingAllDocs]);

  const closeAllMenus = useCallback(() => {
    setCreateMenu(null);
    setImportSubOpen(false);
    setMenuDoc(null);
    setMoveSubOpen(false);
    setMenuFolder(null);
    setThemeMenu(null);
    setAllDocsMenu(null);
  }, []);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAllMenus();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [closeAllMenus]);

  const openCreateDropdown = useCallback(
    (e: MouseEvent, folderId: string | null) => {
      e.stopPropagation();
      const r = e.currentTarget.getBoundingClientRect();
      setMenuDoc(null);
      setMenuFolder(null);
      setImportSubOpen(false);
      setCreateMenu({
        folderId,
        x: Math.min(r.left, window.innerWidth - 220),
        y: Math.min(r.bottom + 6, window.innerHeight - 210),
      });
    },
    []
  );

  const startCreateFolderInline = useCallback(
    (parentId: string | null) => {
      setCreateMenu(null);
      setImportSubOpen(false);
      setMenuFolder(null);
      onSelectFilter('all');
      onExpandAll?.();
      const newId = onCreateFolder(parentId);
      setRenamingFolderId(newId);
      setRenameFolderVal('未命名文件夹');
    },
    [onCreateFolder, onExpandAll, onSelectFilter]
  );

  const commitDocRename = useCallback(
    (docId: string) => {
      const trimmed = renameDocVal.trim();
      if (trimmed) onRenameDoc(docId, trimmed);
      setRenamingDocId(null);
    },
    [onRenameDoc, renameDocVal]
  );

  const commitFolderRename = useCallback(
    (folderId: string) => {
      onRenameFolder(folderId, normalizeRename(renameFolderVal, '未命名文件夹'));
      setRenamingFolderId(null);
    },
    [onRenameFolder, renameFolderVal]
  );

  const startDocRename = useCallback(
    (docId: string) => {
      const target = docs.find((d) => d.id === docId);
      setRenameDocVal(target?.title || '');
      setRenamingDocId(docId);
      setMenuDoc(null);
    },
    [docs]
  );

  const startFolderRename = useCallback(
    (folderId: string) => {
      const target = folders.find((f) => f.id === folderId);
      setRenameFolderVal(target?.name || '');
      setRenamingFolderId(folderId);
      setMenuFolder(null);
    },
    [folders]
  );

  const startAllDocsRename = useCallback(() => {
    setAllDocsVal(allDocsLabel);
    setRenamingAllDocs(true);
    setAllDocsMenu(null);
  }, [allDocsLabel]);

  const commitAllDocsRename = useCallback(
    (value: string) => {
      onRenameAllDocs(normalizeRename(value, '全部文档'));
      setRenamingAllDocs(false);
    },
    [onRenameAllDocs]
  );

  const openAllDocsMenu = useCallback((e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setCreateMenu(null);
    setMenuDoc(null);
    setMenuFolder(null);
    setThemeMenu(null);
    setAllDocsMenu({ x: Math.min(e.clientX, window.innerWidth - 170), y: e.clientY });
  }, []);

  const openDocMenu = useCallback((docId: string, x: number, y: number) => {
    setCreateMenu(null);
    setMenuFolder(null);
    setMoveSubOpen(false);
    setThemeMenu(null);
    setAllDocsMenu(null);
    setMenuDoc({ id: docId, x: Math.min(x, window.innerWidth - 200), y });
  }, []);

  const openFolderMenu = useCallback((folderId: string, x: number, y: number) => {
    setCreateMenu(null);
    setMenuDoc(null);
    setThemeMenu(null);
    setAllDocsMenu(null);
    setMenuFolder({ id: folderId, x: Math.min(x, window.innerWidth - 200), y });
  }, []);

  const toggleThemeMenu = useCallback(
    (e: MouseEvent) => {
      if (themeMenu) {
        setThemeMenu(null);
        return;
      }
      const r = e.currentTarget.getBoundingClientRect();
      setCreateMenu(null);
      setMenuDoc(null);
      setMenuFolder(null);
      setThemeMenu({ x: Math.max(8, r.left), y: Math.max(8, r.top - 116) });
    },
    [themeMenu]
  );

  return {
    // state
    allDocsMenu,
    renamingAllDocs,
    allDocsVal,
    createMenu,
    importSubOpen,
    themeMenu,
    menuDoc,
    moveSubOpen,
    menuFolder,
    renamingDocId,
    renameDocVal,
    renamingFolderId,
    renameFolderVal,
    // setters
    setAllDocsMenu,
    setAllDocsVal,
    setRenamingAllDocs,
    setCreateMenu,
    setImportSubOpen,
    setThemeMenu,
    setMenuDoc,
    setMoveSubOpen,
    setMenuFolder,
    setRenamingDocId,
    setRenameDocVal,
    setRenamingFolderId,
    setRenameFolderVal,
    // actions
    closeAllMenus,
    openCreateDropdown,
    startCreateFolderInline,
    commitDocRename,
    commitFolderRename,
    startDocRename,
    startFolderRename,
    startAllDocsRename,
    commitAllDocsRename,
    openAllDocsMenu,
    openDocMenu,
    openFolderMenu,
    toggleThemeMenu,
  };
}
