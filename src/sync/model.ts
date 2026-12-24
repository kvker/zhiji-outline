import type { AppState } from '../types';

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


export const REMOTE_FILE = 'note-data.json';
export const FORMAT = 'cailian-webdav-v1';

export function normalizeConfig(cfg: WebDAVConfig): WebDAVConfig {
  return {
    url: cfg.url.trim().replace(/\/+$/, '') + '/',
    username: cfg.username.trim(),
    password: cfg.password,
    dir: cfg.dir.trim().replace(/^\/+|\/+$/g, '') || 'caihe',
    autoSync: Boolean(cfg.autoSync),
  };
}

