import { useCallback } from 'react';
import type {Dispatch, SetStateAction} from 'react';
import type { AppState, DocItem, TemplateItem } from '../../types';
import type { ModalKind } from '../app/modalKind';
import {
  createFolderId,
  addDocument,
  addCustomTemplate,
  createFolder,
  deleteFolder,
  expandFolder,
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
  trashDocFromTopBar,
} from './stateOps';
import {
  createDocument,
  createDocumentFromTemplate,
  createTemplateFromDocument,
  duplicateDocument,
} from './documents';

export interface DocActionsParams {
  state: AppState;
  setState: Dispatch<SetStateAction<AppState>>;
  activeDoc: DocItem;
  resetDocView: () => void;
  setRenderEpoch: Dispatch<SetStateAction<number>>;
  requestFocus: (nodeId: string, field?: 'text' | 'note', offset?: number) => void;
  showToast: (msg: string) => void;
  templateTargetFolderId: string | null;
  setTemplateTargetFolderId: Dispatch<SetStateAction<string | null>>;
  setModal: Dispatch<SetStateAction<ModalKind | null>>;
}

/** Orchestrates all document/folder/settings commands from sidebar + top bar + modals. */
export function useDocActions({
  state,
  setState,
  activeDoc,
  resetDocView,
  setRenderEpoch,
  requestFocus,
  showToast,
  templateTargetFolderId,
  setTemplateTargetFolderId,
  setModal,
}: DocActionsParams) {
  const onSelectDoc = useCallback(
    (id: string) => {
      resetDocView();
      setState((s) => selectDoc(s, id));
      setRenderEpoch((e) => e + 1);
    },
    [resetDocView, setRenderEpoch, setState]
  );

  const onNewDoc = useCallback(
    (folderId: string | null = null) => {
      const fresh = createDocument({ folderId, state });
      resetDocView();
      setState((s) => ({
        ...addDocument(s, fresh),
        folders: folderId ? expandFolder(s.folders, folderId) : s.folders,
        sidebarFilter: 'all',
        viewMode: 'outline',
      }));
      setRenderEpoch((e) => e + 1);
      requestFocus(fresh.nodes[0].id, 'text', 0);
      showToast('已新建文档');
    },
    [requestFocus, resetDocView, setRenderEpoch, setState, showToast, state]
  );

  const onCreateFolder = useCallback(
    (parentId: string | null = null) => {
      const newId = createFolderId();
      setState((s) => createFolder(s, parentId, '未命名文件夹', newId).state);
      showToast('已创建文件夹，可直接输入名称');
      return newId;
    },
    [setState, showToast]
  );

  const onRenameFolder = useCallback(
    (folderId: string, name: string) => setState((s) => renameFolder(s, folderId, name)),
    [setState]
  );

  const onRenameAllDocs = useCallback(
    (name: string) => setState((s) => renameAllDocs(s, name)),
    [setState]
  );

  const onDeleteFolder = useCallback(
    (folderId: string) => {
      setState((s) => deleteFolder(s, folderId));
      showToast('已删除文件夹（内含文档已保留至上级目录）');
    },
    [setState, showToast]
  );

  const onToggleFolder = useCallback(
    (folderId: string) => setState((s) => toggleFolder(s, folderId)),
    [setState]
  );

  const onMoveDocToFolder = useCallback(
    (docId: string, folderId: string | null) => {
      setState((s) => moveDocToFolder(s, docId, folderId));
      const targetName = folderId ? state.folders.find((f) => f.id === folderId)?.name || '文件夹' : '根目录';
      showToast(`已移动到「${targetName}」`);
    },
    [setState, showToast, state.folders]
  );

  const onRenameDoc = useCallback(
    (docId: string, title: string) => setState((s) => renameDoc(s, docId, title)),
    [setState]
  );

  const onDuplicateDoc = useCallback(
    (docId: string) => {
      const src = state.docs.find((d) => d.id === docId);
      if (!src) return;
      const copy = duplicateDocument(src);
      setState((s) => ({ ...s, docs: [copy, ...s.docs], activeDocId: copy.id }));
      setRenderEpoch((e) => e + 1);
      showToast('已创建文档副本');
    },
    [setRenderEpoch, setState, showToast, state.docs]
  );

  const onTrashDoc = useCallback(
    (docId: string) => {
      setState((s) => trashDoc(s, docId));
      showToast('文档已移入回收站');
    },
    [setState, showToast]
  );

  const onRestoreDoc = useCallback(
    (docId: string) => {
      setState((s) => restoreDoc(s, docId));
      showToast('已恢复文档');
    },
    [setState, showToast]
  );

  const onPermanentDeleteDoc = useCallback(
    (docId: string) => {
      setState((s) => permanentlyDeleteDoc(s, docId));
      showToast('已彻底删除');
    },
    [setState, showToast]
  );

  const onTrashActiveDoc = useCallback(() => {
    setState((s) => trashDocFromTopBar(s, activeDoc.id));
    showToast('文档已移入回收站');
  }, [activeDoc.id, setState, showToast]);

  const onSetTheme = useCallback(
    (theme: AppState['display']['theme']) => setState((s) => setTheme(s, theme)),
    [setState]
  );

  const onSelectFilter = useCallback(
    (f: AppState['sidebarFilter']) => setState((s) => ({ ...s, sidebarFilter: f })),
    [setState]
  );

  const onUpdateDisplay = useCallback(
    (patch: Partial<AppState['display']>) => setState((s) => setDisplay(s, patch)),
    [setState]
  );

  const onUpdateFeatures = useCallback(
    (patch: Partial<AppState['features']>) => setState((s) => setFeatures(s, patch)),
    [setState]
  );

  const onToggleViewMode = useCallback(
    () => setState((s) => ({ ...s, viewMode: s.viewMode === 'outline' ? 'mindmap' : 'outline' })),
    [setState]
  );

  const onOpenTemplateGallery = useCallback(
    (folderId: string | null) => {
      setTemplateTargetFolderId(folderId);
      setModal('templates');
    },
    [setModal, setTemplateTargetFolderId]
  );

  const onUseTemplate = useCallback(
    (tpl: TemplateItem) => {
      const fresh = createDocumentFromTemplate(tpl, templateTargetFolderId);
      resetDocView();
      setModal(null);
      setState((s) => ({
        ...addDocument(s, fresh),
        folders: templateTargetFolderId ? expandFolder(s.folders, templateTargetFolderId) : s.folders,
        sidebarFilter: 'all',
        viewMode: 'outline',
      }));
      setRenderEpoch((ep) => ep + 1);
      showToast(`已从模板创建「${tpl.title}」`);
    },
    [resetDocView, setModal, setRenderEpoch, setState, showToast, templateTargetFolderId]
  );

  const onDeleteCustomTemplate = useCallback(
    (tplId: string) => {
      setState((s) => removeCustomTemplate(s, tplId));
      showToast('已删除个人模板');
    },
    [setState, showToast]
  );

  const onSaveCurrentAsTemplate = useCallback(() => {
    const tpl = createTemplateFromDocument(activeDoc);
    setState((s) => addCustomTemplate(s, tpl));
    showToast(`已将「${tpl.title}」保存到我的模板`);
  }, [activeDoc, setState, showToast]);

  return {
    onSelectDoc,
    onNewDoc,
    onCreateFolder,
    onRenameFolder,
    onRenameAllDocs,
    onDeleteFolder,
    onToggleFolder,
    onMoveDocToFolder,
    onRenameDoc,
    onDuplicateDoc,
    onTrashDoc,
    onRestoreDoc,
    onPermanentDeleteDoc,
    onTrashActiveDoc,
    onSetTheme,
    onSelectFilter,
    onUpdateDisplay,
    onUpdateFeatures,
    onToggleViewMode,
    onOpenTemplateGallery,
    onUseTemplate,
    onDeleteCustomTemplate,
    onSaveCurrentAsTemplate,
  };
}
