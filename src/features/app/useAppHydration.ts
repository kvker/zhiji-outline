import { useEffect, useState } from 'react';
import type { AppState } from '../../types';
import { loadAppState, saveAppState } from '../../storage';

/** Read a doc/node deep-link from the URL hash. */
export function readHashTarget(): { docId: string | null; nodeId: string | null } {
  if (typeof window === 'undefined') return { docId: null, nodeId: null };
  const hash = window.location.hash.replace(/^#/, '');
  const params = new URLSearchParams(hash);
  return { docId: params.get('doc'), nodeId: params.get('node') };
}

export function useAppHydration(onLoaded: (loaded: AppState, hashNodeId: string | null) => void): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    let alive = true;
    loadAppState().then((loaded) => {
      if (!alive) return;
      const { docId, nodeId } = readHashTarget();
      if (docId && loaded.docs.some((d) => d.id === docId && !d.trashed)) {
        loaded.activeDocId = docId;
      }
      onLoaded(loaded, nodeId);
      setHydrated(true);
    });
    return () => {
      alive = false;
    };
    // onLoaded is expected to be stable (useCallback in App)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return hydrated;
}

/** Persist app state into IndexedDB, debounced. */
export function useDebouncedSave(state: AppState, hydrated: boolean): void {
  useEffect(() => {
    if (!hydrated) return;
    const t = window.setTimeout(() => {
      saveAppState(state);
    }, 220);
    return () => window.clearTimeout(t);
  }, [state, hydrated]);
}
