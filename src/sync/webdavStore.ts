import { createStore, get, set } from 'idb-keyval';
import { normalizeConfig, type SyncMeta, type WebDAVConfig } from './model';

const store = createStore('cailian_sync', 'kv');
const CONFIG_KEY = 'config';
const META_KEY = 'meta';
const BACKUP_KEY = 'backup';

export async function loadSyncConfig(): Promise<WebDAVConfig | null> {
  const raw = await get<WebDAVConfig>(CONFIG_KEY, store);
  if (!raw || !raw.url) return null;
  return normalizeConfig(raw);
}

export async function saveSyncConfig(cfg: WebDAVConfig): Promise<WebDAVConfig> {
  const normalized = normalizeConfig(cfg);
  const old = await loadSyncConfig();
  await set(CONFIG_KEY, normalized, store);
  if (
    !old ||
    old.url !== normalized.url ||
    old.username !== normalized.username ||
    old.dir !== normalized.dir
  ) {
    const meta = await loadSyncMeta();
    meta.lastSyncedHash = null;
    meta.lastRemoteEtag = null;
    meta.lastSyncedAt = null;
    await set(META_KEY, meta, store);
  }
  return normalized;
}

export async function loadSyncMeta(): Promise<SyncMeta> {
  const raw = await get<SyncMeta>(META_KEY, store);
  if (raw && raw.deviceId) return raw;
  const meta: SyncMeta = {
    deviceId: makeDeviceId(),
    lastSyncedHash: null,
    lastRemoteEtag: null,
    lastSyncedAt: null,
    pendingLocal: false,
  };
  await set(META_KEY, meta, store);
  return meta;
}

export async function markPendingLocal(): Promise<void> {
  try {
    const meta = await loadSyncMeta();
    if (meta.pendingLocal) return;
    meta.pendingLocal = true;
    await set(META_KEY, meta, store);
  } catch {
    // best effort; local state remains in IndexedDB
  }
}
export async function saveSyncMeta(meta: SyncMeta): Promise<void> {
  await set(META_KEY, meta, store);
}

function makeDeviceId(): string {
  try {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
      return crypto.randomUUID();
    }
  } catch {
    // ignore
  }
  return `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function saveLocalBackup(reason: string, payload: unknown): Promise<void> {
  try {
    await set(BACKUP_KEY, { savedAt: Date.now(), reason, payload }, store);
  } catch {
    // Backup is best effort
  }
}
