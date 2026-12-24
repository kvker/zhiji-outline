import { createStore, get, set } from 'idb-keyval';
import type { AppState, DocItem, FolderItem, TemplateItem } from './types';

export interface WebDAVConfig {
  url: string;
  username: string;
  password: string;
  dir: string;
  autoSync: boolean;
}

export interface SyncMeta {
  deviceId: string;
  lastSyncedHash: string | null;
  lastRemoteEtag: string | null;
  lastSyncedAt: number | null;
  /** 离线期间有本地修改，恢复联网后优先把本地推到云端 */
  pendingLocal?: boolean;
}

export interface RemoteEnvelope {
  format: 'cailian-webdav-v1';
  rev: number;
  deviceId: string;
  updatedAt: number;
  state: AppState;
}

export type SyncResult =
  | {
      kind: 'noop' | 'created' | 'pushed' | 'pulled' | 'merged';
      message: string;
      state?: AppState;
      hash?: string;
      etag?: string | null;
    }
  | {
      kind: 'conflict';
      message: string;
      remoteHash: string;
      remoteEtag: string | null;
      remoteUpdatedAt: number;
      localHash: string;
    };

export class SyncError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.name = 'SyncError';
    this.code = code;
  }
}

const store = createStore('cailian_sync', 'kv');
const CONFIG_KEY = 'config';
const META_KEY = 'meta';
const BACKUP_KEY = 'backup';
const REMOTE_FILE = 'note-data.json';
const FORMAT = 'cailian-webdav-v1';

export function normalizeConfig(cfg: WebDAVConfig): WebDAVConfig {
  return {
    url: cfg.url.trim().replace(/\/+$/, '') + '/',
    username: cfg.username.trim(),
    password: cfg.password,
    dir: cfg.dir.trim().replace(/^\/+|\/+$/g, '') || 'caihe',
    autoSync: Boolean(cfg.autoSync),
  };
}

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

function basicAuth(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let bin = '';
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return `Basic ${btoa(bin)}`;
}

function encodePath(dir: string): string {
  return dir
    .split('/')
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

function fileUrl(cfg: WebDAVConfig, file: string): string {
  const dir = encodePath(cfg.dir);
  return `${cfg.url}${dir ? `${dir}/` : ''}${encodeURIComponent(file)}`;
}

function dirUrl(cfg: WebDAVConfig, suffix = ''): string {
  const dir = encodePath(`${cfg.dir}${suffix ? `/${suffix}` : ''}`);
  return `${cfg.url}${dir}/`;
}

async function request(
  cfg: WebDAVConfig,
  url: string,
  init: RequestInit = {},
  timeoutMs = 25000
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = {
      ...((init.headers as Record<string, string>) || {}),
      Authorization: basicAuth(cfg.username, cfg.password),
    };
    return await fetch(url, {
      ...init,
      headers,
      cache: 'no-store',
      credentials: 'omit',
      signal: controller.signal,
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      throw new SyncError('请求超时，请检查网络或 WebDAV 服务器地址', 'timeout');
    }
    throw new SyncError(
      '网络请求失败（可能是 CORS 限制、证书问题或离线）',
      'network'
    );
  } finally {
    window.clearTimeout(timer);
  }
}

function checkAuthOrThrow(res: Response, action: string): void {
  if (res.status === 401 || res.status === 403) {
    throw new SyncError(`认证失败（${res.status}），请检查用户名/应用密码`, 'auth');
  }
}

function stableSerialize(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((v) => stableSerialize(v)).join(',')}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  return `{${keys
    .filter((k) => record[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${stableSerialize(record[k])}`)
    .join(',')}}`;
}

export async function hashText(text: string): Promise<string> {
  try {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    // Fallback for non-secure contexts: FNV-1a 64-ish pair
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ c, 0x85ebca6b) >>> 0;
    }
    return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}${text.length.toString(16)}`;
  }
}

export async function hashState(state: AppState): Promise<string> {
  return hashText(stableSerialize(state));
}

function quickHash(text: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

/** 只比较笔记内容（文档/文件夹/模板/删除标记），忽略各自设备的界面偏好 */
export async function hashContent(state: AppState): Promise<string> {
  const sorted = <T extends { id: string }>(arr: T[] | undefined): T[] =>
    [...(arr || [])].sort((a, b) => a.id.localeCompare(b.id));
  return hashText(
    stableSerialize({
      docs: sorted(state.docs),
      folders: sorted(state.folders),
      customTemplates: sorted(state.customTemplates),
      deletedDocIds: [...(state.deletedDocIds || [])].sort(),
    })
  );
}

function docBodyForCompare(doc: DocItem): string {
  const { title: _title, trashed: _trashed, updatedAt: _updatedAt, ...rest } = doc;
  return stableSerialize(rest);
}

/** 不丢数据的合并：两边文档取并集；同 id 内容不同则保留两份（副本 id 确定化）；同名追加 --2/--3 */
export function mergeStates(local: AppState, remote: AppState): AppState {
  const deleted = new Set<string>([...(local.deletedDocIds || []), ...(remote.deletedDocIds || [])]);

  const byId = new Map<string, Map<string, DocItem[]>>();
  const idOrder: string[] = [];
  for (const src of [local.docs, remote.docs]) {
    for (const doc of src || []) {
      if (deleted.has(doc.id)) continue;
      // 已移除的「今日速记」旧数据不再合并回来
      if ((doc as { isDaily?: boolean }).isDaily || doc.id.startsWith('daily_')) continue;
      const sig = quickHash(docBodyForCompare(doc));
      let sigMap = byId.get(doc.id);
      if (!sigMap) {
        sigMap = new Map();
        byId.set(doc.id, sigMap);
        idOrder.push(doc.id);
      }
      const variants = sigMap.get(sig) || [];
      variants.push(doc);
      sigMap.set(sig, variants);
    }
  }

  const usedIds = new Set<string>(byId.keys());
  const mergedDocs: DocItem[] = [];
  for (const origId of idOrder) {
    const sigMap = byId.get(origId)!;
    const clusters = Array.from(sigMap.entries()).map(([sig, variants]) => {
      const sorted = variants
        .slice()
        .sort(
          (a, b) =>
            (b.updatedAt || 0) - (a.updatedAt || 0) ||
            (a.title || '').localeCompare(b.title || '') ||
            a.id.localeCompare(b.id)
        );
      const base = sorted[0];
      return {
        sig,
        latest: Math.max(...variants.map((v) => v.updatedAt || 0)),
        doc: {
          ...base,
          updatedAt: Math.max(...variants.map((v) => v.updatedAt || 0)),
        },
      };
    });
    clusters.sort((a, b) => b.latest - a.latest || a.sig.localeCompare(b.sig));
    clusters.forEach((cluster, idx) => {
      let id = origId;
      if (idx > 0) {
        const stem = `${origId}--${cluster.sig.slice(0, 8)}`;
        let candidate = stem;
        let n = 2;
        while (usedIds.has(candidate)) candidate = `${stem}-${n++}`;
        usedIds.add(candidate);
        id = candidate;
      }
      mergedDocs.push({ ...cluster.doc, id });
    });
  }

  // 同名文档（未在回收站）：按创建时间先后，后来的加 --2 / --3 后缀
  const usedTitles = new Set<string>();
  const titleOrder = mergedDocs
    .filter((d) => !d.trashed && (d.title || '').trim())
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0) || a.id.localeCompare(b.id));
  for (const doc of titleOrder) {
    const baseTitle = doc.title;
    let candidate = baseTitle;
    let n = 2;
    while (usedTitles.has(candidate)) candidate = `${baseTitle}--${n++}`;
    if (candidate !== doc.title) doc.title = candidate;
    usedTitles.add(candidate);
  }

  // 文件夹并集；同 id 不同名字时按序列化结果确定性取一个
  const folderMap = new Map<string, FolderItem>();
  for (const src of [local.folders, remote.folders]) {
    for (const folder of src || []) {
      const existing = folderMap.get(folder.id);
      if (!existing) {
        folderMap.set(folder.id, { ...folder });
      } else if (stableSerialize(existing) !== stableSerialize(folder)) {
        if (stableSerialize(folder) < stableSerialize(existing)) {
          folderMap.set(folder.id, { ...folder });
        }
      }
    }
  }

  // 模板并集（同 id 不同内容取确定性一个）
  const templateMap = new Map<string, TemplateItem>();
  for (const src of [local.customTemplates, remote.customTemplates]) {
    for (const tpl of src || []) {
      const existing = templateMap.get(tpl.id);
      if (!existing) {
        templateMap.set(tpl.id, { ...tpl });
      } else if (stableSerialize(existing) !== stableSerialize(tpl)) {
        if (stableSerialize(tpl) < stableSerialize(existing)) {
          templateMap.set(tpl.id, { ...tpl });
        }
      }
    }
  }

  const activeDocId = mergedDocs.some((d) => d.id === local.activeDocId && !d.trashed)
    ? local.activeDocId
    : mergedDocs.find((d) => !d.trashed)?.id || local.activeDocId;

  return {
    ...local,
    docs: mergedDocs,
    folders: Array.from(folderMap.values()),
    customTemplates: Array.from(templateMap.values()),
    deletedDocIds: Array.from(deleted).sort(),
    activeDocId,
  };
}

async function ensureDir(cfg: WebDAVConfig): Promise<void> {
  const segments = cfg.dir.split('/').filter(Boolean);
  let prefix = '';
  for (const seg of segments) {
    prefix = prefix ? `${prefix}/${seg}` : seg;
    const url = `${cfg.url}${encodePath(prefix)}/`;
    const res = await request(cfg, url, { method: 'MKCOL' });
    checkAuthOrThrow(res, 'MKCOL');
    if (![200, 201, 204, 405, 301].includes(res.status)) {
      const text = await res.text().catch(() => '');
      throw new SyncError(`创建云端目录失败（HTTP ${res.status}）${text ? `：${text.slice(0, 120)}` : ''}`, 'mkcol');
    }
  }
}

async function getRemote(
  cfg: WebDAVConfig
): Promise<{
  exists: boolean;
  envelope?: RemoteEnvelope;
  etag: string | null;
  hash?: string;
}> {
  const res = await request(cfg, fileUrl(cfg, REMOTE_FILE), { method: 'GET' });
  checkAuthOrThrow(res, 'GET');
  if (res.status === 404) return { exists: false, etag: null };
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new SyncError(`读取云端数据失败（HTTP ${res.status}）${text ? `：${text.slice(0, 120)}` : ''}`, 'get');
  }
  const etag = res.headers.get('etag');
  const raw = await res.text();
  let envelope: RemoteEnvelope;
  try {
    envelope = JSON.parse(raw) as RemoteEnvelope;
  } catch {
    throw new SyncError('云端文件不是有效的 JSON，可能不是采荷的同步文件', 'parse');
  }
  if (
    !envelope ||
    envelope.format !== FORMAT ||
    !envelope.state ||
    !Array.isArray(envelope.state.docs)
  ) {
    throw new SyncError('云端文件格式不兼容（不是 cailian-webdav-v1）', 'format');
  }
  const hash = await hashState(envelope.state);
  return { exists: true, envelope, etag, hash };
}

async function putRemote(
  cfg: WebDAVConfig,
  envelope: RemoteEnvelope,
  opts: { etag?: string | null; ifNoneMatch?: boolean } = {}
): Promise<{ etag: string | null; hash: string }> {
  await ensureDir(cfg);
  const headers: Record<string, string> = { 'Content-Type': 'application/json; charset=utf-8' };
  if (opts.etag) headers['If-Match'] = opts.etag;
  if (opts.ifNoneMatch) headers['If-None-Match'] = '*';
  const res = await request(cfg, fileUrl(cfg, REMOTE_FILE), {
    method: 'PUT',
    headers,
    body: JSON.stringify(envelope),
  });
  checkAuthOrThrow(res, 'PUT');
  if (res.status === 412 || res.status === 409) {
    throw new SyncError('远端数据已被其他设备更新', 'precondition');
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new SyncError(`上传云端失败（HTTP ${res.status}）${text ? `：${text.slice(0, 120)}` : ''}`, 'put');
  }
  const expectedHash = await hashState(envelope.state);
  const verify = await getRemote(cfg);
  if (!verify.exists || verify.hash !== expectedHash) {
    throw new SyncError('上传后回读校验失败，请稍后重试', 'verify');
  }
  return { etag: verify.etag ?? res.headers.get('etag'), hash: expectedHash };
}

async function deleteFile(cfg: WebDAVConfig, url: string): Promise<void> {
  const res = await request(cfg, url, { method: 'DELETE' });
  checkAuthOrThrow(res, 'DELETE');
  if (![200, 204, 404].includes(res.status)) {
    const text = await res.text().catch(() => '');
    throw new SyncError(`删除测试文件失败（HTTP ${res.status}）${text ? `：${text.slice(0, 120)}` : ''}`, 'delete');
  }
}

export async function testWebDAVConnection(cfg: WebDAVConfig): Promise<string> {
  const normalized = normalizeConfig(cfg);
  if (!/^https?:\/\//i.test(normalized.url)) {
    throw new SyncError('请填写以 http(s):// 开头的 WebDAV 地址', 'config');
  }
  await ensureDir(normalized);
  const name = `_caihe_test_${Date.now()}.txt`;
  const url = fileUrl(normalized, name);
  const content = `caihe webdav test ${Date.now()}`;
  try {
    const put = await request(normalized, url, {
      method: 'PUT',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      body: content,
    });
    checkAuthOrThrow(put, 'PUT');
    if (!put.ok) {
      const text = await put.text().catch(() => '');
      throw new SyncError(`写入失败（HTTP ${put.status}）${text ? `：${text.slice(0, 120)}` : ''}`, 'put');
    }
    const got = await request(normalized, url, { method: 'GET' });
    if (!got.ok) throw new SyncError(`读取失败（HTTP ${got.status}）`, 'get');
    const body = await got.text();
    if (body !== content) throw new SyncError('写入后读回内容不一致', 'verify');
  } finally {
    await deleteFile(normalized, url).catch(() => undefined);
  }
  return '连接成功：已成功在 WebDAV 目录写入并读回测试文件';
}

function buildEnvelope(state: AppState, rev: number, deviceId: string): RemoteEnvelope {
  return {
    format: FORMAT,
    rev,
    deviceId,
    updatedAt: Date.now(),
    state,
  };
}

async function saveLocalBackup(reason: string, payload: unknown): Promise<void> {
  try {
    await set(BACKUP_KEY, { savedAt: Date.now(), reason, payload }, store);
  } catch {
    // Backup is best effort
  }
}

export async function syncNow(
  rawCfg: WebDAVConfig,
  state: AppState,
  direction: 'both' | 'push' | 'pull' = 'both'
): Promise<SyncResult> {
  const cfg = normalizeConfig(rawCfg);
  if (!/^https?:\/\//i.test(cfg.url)) {
    throw new SyncError('请先配置 WebDAV 地址', 'config');
  }
  const meta = await loadSyncMeta();

  if (direction === 'pull') {
    const remote = await getRemote(cfg);
    if (!remote.exists || !remote.envelope || !remote.hash) {
      throw new SyncError('云端还没有同步数据', 'notfound');
    }
    await saveLocalBackup('pull', state);
    meta.lastSyncedHash = remote.hash;
    meta.lastRemoteEtag = remote.etag;
    meta.lastSyncedAt = Date.now();
    meta.pendingLocal = false;
    await set(META_KEY, meta, store);
    return {
      kind: 'pulled',
      message: '已用云端数据覆盖本地',
      state: remote.envelope.state,
      hash: remote.hash,
      etag: remote.etag,
    };
  }

  if (direction === 'push') {
    const remote = await getRemote(cfg);
    if (remote.exists && remote.envelope) {
      await saveLocalBackup('push-overwrite-remote', remote.envelope);
    }
    const rev = (remote.exists && remote.envelope ? remote.envelope.rev : 0) + 1;
    const envelope = buildEnvelope(state, rev, meta.deviceId);
    const written = await putRemote(cfg, envelope, {});
    meta.lastSyncedHash = written.hash;
    meta.lastRemoteEtag = written.etag;
    meta.lastSyncedAt = Date.now();
    meta.pendingLocal = false;
    await set(META_KEY, meta, store);
    return {
      kind: 'pushed',
      message: '已用本地数据覆盖云端',
      hash: written.hash,
      etag: written.etag,
    };
  }

  // 合并模式：始终拉取云端与本地合并，不设权威；云端没有的内容会补推到云端
  for (let attempt = 0; attempt < 3; attempt++) {
    const remote = await getRemote(cfg);

    if (!remote.exists || !remote.envelope) {
      const envelope = buildEnvelope(state, 1, meta.deviceId);
      const written = await putRemote(cfg, envelope, { ifNoneMatch: true }).catch(async (err) => {
        if (err instanceof SyncError && err.code === 'precondition') return null;
        throw err;
      });
      if (!written) continue;
      meta.lastSyncedHash = written.hash;
      meta.lastRemoteEtag = written.etag;
      meta.lastSyncedAt = Date.now();
      meta.pendingLocal = false;
      await set(META_KEY, meta, store);
      return {
        kind: 'created',
        message: '已创建云端同步数据',
        hash: written.hash,
        etag: written.etag,
      };
    }

    const localContentHash = await hashContent(state);
    const remoteContentHash = await hashContent(remote.envelope.state);
    const mergedState = mergeStates(state, remote.envelope.state);
    const mergedContentHash = await hashContent(mergedState);
    const localChanged = mergedContentHash !== localContentHash;
    const remoteChanged = mergedContentHash !== remoteContentHash;

    if (!remoteChanged) {
      meta.lastSyncedHash = remote.hash || remoteContentHash;
      meta.lastRemoteEtag = remote.etag;
      meta.lastSyncedAt = Date.now();
      meta.pendingLocal = false;
      await set(META_KEY, meta, store);
      if (localChanged) {
        return {
          kind: 'merged',
          message: '已合并云端与本地数据',
          state: mergedState,
          hash: mergedContentHash,
          etag: remote.etag,
        };
      }
      return {
        kind: 'noop',
        message: '已是最新（本地与云端一致）',
        hash: mergedContentHash,
        etag: remote.etag,
      };
    }

    const envelope = buildEnvelope(
      mergedState,
      (remote.envelope.rev || 0) + 1,
      meta.deviceId
    );
    try {
      const written = await putRemote(cfg, envelope, { etag: remote.etag });
      meta.lastSyncedHash = written.hash;
      meta.lastRemoteEtag = written.etag;
      meta.lastSyncedAt = Date.now();
      meta.pendingLocal = false;
      await set(META_KEY, meta, store);
      if (localChanged) {
        return {
          kind: 'merged',
          message: '已合并云端与本地数据',
          state: mergedState,
          hash: mergedContentHash,
          etag: written.etag,
        };
      }
      return {
        kind: 'pushed',
        message: '已同步到云端',
        hash: written.hash,
        etag: written.etag,
      };
    } catch (err) {
      if (err instanceof SyncError && err.code === 'precondition') {
        // 其他设备刚好写入，重新读取后再次合并
        continue;
      }
      throw err;
    }
  }

  throw new SyncError('云端频繁被其他设备更新，请稍后重试', 'precondition');
}
