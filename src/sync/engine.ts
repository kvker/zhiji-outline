import type { AppState } from '../types';
import {
  FORMAT,
  SyncError,
  normalizeConfig,
  type RemoteEnvelope,
  type SyncResult,
  type WebDAVConfig,
} from './model';
import { hashContent } from './hash';
import { mergeStates } from './merge';
import {
  loadSyncMeta,
  saveLocalBackup,
  saveSyncMeta,
} from './webdavStore';
import {
  getRemote,
  putRemote,
} from './webdavClient';

function buildEnvelope(state: AppState, rev: number, deviceId: string): RemoteEnvelope {
  return {
    format: FORMAT,
    rev,
    deviceId,
    updatedAt: Date.now(),
    state,
  };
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
    await saveSyncMeta(meta);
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
    await saveSyncMeta(meta);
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
      const written = await putRemote(cfg, envelope, { ifNoneMatch: true }).catch(async (err: unknown) => {
        if (err instanceof SyncError && err.code === 'precondition') return null;
        throw err;
      });
      if (!written) continue;
      meta.lastSyncedHash = written.hash;
      meta.lastRemoteEtag = written.etag;
      meta.lastSyncedAt = Date.now();
      meta.pendingLocal = false;
      await saveSyncMeta(meta);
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
      await saveSyncMeta(meta);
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
      await saveSyncMeta(meta);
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
