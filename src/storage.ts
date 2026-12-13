import { get, set } from 'idb-keyval';
import type { AppState } from './types';
import { createSeedState } from './data/seed';

const STORAGE_KEY = 'zhiji_mubu_v4_state';

function mergeWithSeed(saved: AppState): AppState {
  const seed = createSeedState();
  return {
    ...seed,
    ...saved,
    folders: Array.isArray(saved.folders)
      ? saved.folders.map((f) => ({ parentId: null, ...f }))
      : seed.folders,
    customTemplates: Array.isArray(saved.customTemplates) ? saved.customTemplates : [],
    historyStructures: Array.isArray(saved.historyStructures) ? saved.historyStructures : [],
    historyThemes: Array.isArray(saved.historyThemes) ? saved.historyThemes : [],
    display: { ...seed.display, ...(saved.display || {}) },
    features: { ...seed.features, ...(saved.features || {}) },
  };
}

export async function loadAppState(): Promise<AppState> {
  try {
    const saved = await get<AppState>(STORAGE_KEY);
    if (saved && Array.isArray(saved.docs) && saved.docs.length > 0) {
      return mergeWithSeed(saved);
    }
  } catch {
    // Fallback to localStorage below
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && Array.isArray(parsed.docs) && parsed.docs.length > 0) {
        return mergeWithSeed(parsed);
      }
    }
  } catch {
    // Ignore corrupt localStorage
  }

  return createSeedState();
}

export async function saveAppState(state: AppState): Promise<void> {
  try {
    await set(STORAGE_KEY, state);
  } catch {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota exceeded
    }
  }
}
