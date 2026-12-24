import { get, set } from 'idb-keyval';
import type { AppState } from './types';
import { createSeedState } from './data/seed';

const STORAGE_KEY = 'cailian_note_data';

function mergeWithSeed(saved: AppState): AppState {
  const seed = createSeedState();
  // 今日速记功能已移除：过滤掉旧版本留下的速记文档
  const docs = (Array.isArray(saved.docs) ? saved.docs : []).filter(
    (d) => !(d as { isDaily?: boolean }).isDaily
  );
  const savedTheme = saved.display?.theme;
  return {
    ...seed,
    ...saved,
    docs: docs.length > 0 ? docs : seed.docs,
    folders: Array.isArray(saved.folders)
      ? saved.folders.map((f) => ({ parentId: null, ...f }))
      : seed.folders,
    customTemplates: Array.isArray(saved.customTemplates) ? saved.customTemplates : [],
    historyStructures: Array.isArray(saved.historyStructures) ? saved.historyStructures : [],
    historyThemes: Array.isArray(saved.historyThemes) ? saved.historyThemes : [],
    sidebarFilter: saved.sidebarFilter === 'trash' ? 'trash' : 'all',
    display: {
      ...seed.display,
      ...(saved.display || {}),
      // 旧版只有浅色/深色：默认的浅色迁移为新的「系统」默认
      theme: savedTheme === 'dark' ? 'dark' : 'system',
    },
    features: { ...seed.features, ...(saved.features || {}) },
    deletedDocIds: Array.isArray(saved.deletedDocIds) ? saved.deletedDocIds : [],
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
