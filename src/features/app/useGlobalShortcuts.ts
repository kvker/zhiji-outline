import { useEffect, type Dispatch, type SetStateAction } from 'react';
import type { AppState, DisplaySettings, FeatureSwitches } from '../../types';
import type { ModalKind } from './modalKind';
import { expandToLevel } from '../../utils/tree';

export type { ModalKind } from './modalKind';

export interface GlobalShortcutParams {
  viewMode: AppState['viewMode'];
  handleUndo: () => void;
  handleRedo: () => void;
  mutateActiveDoc: (updater: (doc: AppState['docs'][number]) => AppState['docs'][number]) => void;
  showToast: (msg: string) => void;
  setModal: Dispatch<SetStateAction<ModalKind | null>>;
  setFindOpen: Dispatch<SetStateAction<boolean>>;
  setViewMode: (updater: (s: AppState) => AppState) => void;
  setOutlinerZoom: Dispatch<SetStateAction<number>>;
}

/** Global keyboard shortcuts that are not paragraph-local. */
export function useGlobalShortcuts({
  viewMode,
  handleUndo,
  handleRedo,
  mutateActiveDoc,
  showToast,
  setModal,
  setFindOpen,
  setViewMode,
  setOutlinerZoom,
}: GlobalShortcutParams): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const tag = (e.target as HTMLElement)?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA';

      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (inInput) return;
        e.preventDefault();
        handleUndo();
        return;
      }
      if ((mod && e.shiftKey && e.key.toLowerCase() === 'z') || (mod && e.key.toLowerCase() === 'y')) {
        if (inInput) return;
        e.preventDefault();
        handleRedo();
        return;
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setModal('search');
        return;
      }
      if (mod && !e.shiftKey && e.key.toLowerCase() === 'k') {
        const sel = window.getSelection();
        if (!sel || sel.isCollapsed) {
          e.preventDefault();
          setModal('search');
        }
        return;
      }
      if (mod && !e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setFindOpen(true);
        return;
      }
      if (mod && e.key === '/') {
        e.preventDefault();
        setModal((m) => (m === 'shortcuts' ? null : 'shortcuts'));
        return;
      }
      if (mod && e.altKey && e.shiftKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setViewMode((s) => ({ ...s, viewMode: s.viewMode === 'outline' ? 'mindmap' : 'outline' }));
        return;
      }
      if (mod && e.altKey && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setModal('present');
        return;
      }
      if (mod && e.altKey && !e.shiftKey && ['1', '2', '3'].includes(e.key)) {
        e.preventDefault();
        const lvl = Number(e.key) as 1 | 2 | 3;
        mutateActiveDoc((d) => ({ ...d, nodes: expandToLevel(d.nodes, lvl) }));
        showToast(`已展开至第 ${lvl} 级`);
        return;
      }
      if (viewMode === 'outline' && mod && !e.altKey && !e.shiftKey) {
        if (e.key === '=' || e.key === '+') {
          e.preventDefault();
          setOutlinerZoom((z) => Math.min(1.6, +(z + 0.1).toFixed(2)));
          return;
        }
        if (e.key === '-') {
          e.preventDefault();
          setOutlinerZoom((z) => Math.max(0.7, +(z - 0.1).toFixed(2)));
          return;
        }
        if (e.key === '0') {
          e.preventDefault();
          setOutlinerZoom(1);
          return;
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, handleUndo, handleRedo, mutateActiveDoc, showToast, setModal, setFindOpen, setViewMode, setOutlinerZoom]);
}

export type DisplayPatch = Partial<DisplaySettings>;
export type FeaturePatch = Partial<FeatureSwitches>;
