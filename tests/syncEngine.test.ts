import { beforeEach, describe, expect, it, vi } from 'vitest';

const idbData = vi.hoisted(() => new Map<string, unknown>());
vi.mock('idb-keyval', () => ({
  createStore: () => ({}),
  get: async (key: string) => idbData.get(key),
  set: async (key: string, value: unknown) => {
    idbData.set(key, value);
  },
}));

import {
  SyncError,
  loadSyncMeta,
  markPendingLocal,
  saveSyncConfig,
  syncNow,
} from '../src/webdavSync';
import type { SyncResult, WebDAVConfig } from '../src/webdavSync';
import type { AppState } from '../src/types';
import { makeDoc, makeNode, makeState } from './factories';

const CFG: WebDAVConfig = {
  url: 'https://dav.test/dav/',
  username: 'files',
  password: 'pw',
  dir: 'caihe',
  autoSync: true,
};

interface FakeServer {
  body: string | null;
  etag: string;
  rev: number;
  puts: number;
  calls: Array<{ method: string; url: string; headers: Record<string, string> }>;
  onPut?: (server: FakeServer) => Response | null;
}

function envelope(state: AppState, rev = 1): string {
  return JSON.stringify({
    format: 'cailian-webdav-v1',
    rev,
    deviceId: 'other-device',
    updatedAt: 1000,
    state,
  });
}

function installServer(initial: Partial<FakeServer> = {}): FakeServer {
  const server: FakeServer = {
    body: null,
    etag: '"1"',
    rev: 1,
    puts: 0,
    calls: [],
    ...initial,
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const url = String(input);
      const method = init.method || 'GET';
      const headers = { ...((init.headers as Record<string, string>) || {}) };
      server.calls.push({ method, url, headers });

      if (method === 'MKCOL') return new Response(null, { status: 200 });
      if (method === 'GET' && url.endsWith('/note-data.json')) {
        if (server.body === null) return new Response('missing', { status: 404 });
        return new Response(server.body, { status: 200, headers: { etag: server.etag } });
      }
      if (method === 'PUT' && url.endsWith('/note-data.json')) {
        server.puts += 1;
        if (server.onPut) {
          const override = server.onPut(server);
          if (override) return override;
        }
        if (headers['If-None-Match'] === '*' && server.body !== null) {
          return new Response(null, { status: 412 });
        }
        if (headers['If-Match'] && headers['If-Match'] !== server.etag) {
          return new Response(null, { status: 412 });
        }
        if (typeof init.body !== 'string') return new Response(null, { status: 400 });
        server.body = init.body;
        server.rev += 1;
        server.etag = `"${server.rev}"`;
        return new Response(null, { status: 201, headers: { etag: server.etag } });
      }
      return new Response('not found', { status: 404 });
    })
  );
  return server;
}

function storedState(server: FakeServer): AppState {
  return JSON.parse(server.body || '{}').state as AppState;
}

function resultState(result: SyncResult): AppState {
  if (!('state' in result) || !result.state) throw new Error('expected state in sync result');
  return result.state;
}

beforeEach(() => {
  idbData.clear();
  vi.unstubAllGlobals();
  return saveSyncConfig(CFG).then(() => undefined);
});

describe('syncNow（WebDAV 同步编排）', () => {
  it('云端为空时创建云端文件，并清理 pendingLocal', async () => {
    const server = installServer();
    await markPendingLocal();
    expect((await loadSyncMeta()).pendingLocal).toBe(true);

    const local = makeState({ docs: [makeDoc('a', '本地文档')] });
    const result = await syncNow(CFG, local, 'both');

    expect(result.kind).toBe('created');
    expect(server.body).not.toBeNull();
    expect(storedState(server).docs.map((d) => d.id)).toEqual(['a']);
    expect((await loadSyncMeta()).pendingLocal).toBe(false);
    expect((await loadSyncMeta()).lastSyncedAt).toBeGreaterThan(0);
  });

  it('合并本地与云端文档并推送合并结果，再次同步为 noop', async () => {
    const server = installServer({
      body: envelope(makeState({ docs: [makeDoc('b', '云端文档')] })),
    });
    const local = makeState({ docs: [makeDoc('a', '本地文档')] });

    const first = await syncNow(CFG, local, 'both');
    expect(first.kind).toBe('merged');
    const mergedState = resultState(first);
    expect(mergedState.docs.map((d) => d.id).sort()).toEqual(['a', 'b']);
    expect(storedState(server).docs.map((d) => d.id).sort()).toEqual(['a', 'b']);

    const putsAfterFirst = server.puts;
    const second = await syncNow(CFG, mergedState, 'both');
    expect(second.kind).toBe('noop');
    expect(server.puts).toBe(putsAfterFirst);
  });

  it('同 id 正文冲突保留两个版本，重复同步不会继续生成副本', async () => {
    const remoteDoc = makeDoc('x', '爱与今天', {
      updatedAt: 1000,
      nodes: [makeNode('n1', '云端版本')],
    });
    const localDoc = makeDoc('x', '爱与今天', {
      updatedAt: 2000,
      nodes: [makeNode('n1', '本地版本')],
    });
    const server = installServer({ body: envelope(makeState({ docs: [remoteDoc] })) });

    const first = await syncNow(CFG, makeState({ docs: [localDoc] }), 'both');
    expect(first.kind).toBe('merged');
    const mergedState = resultState(first);
    expect(mergedState.docs).toHaveLength(2);
    const copyId = mergedState.docs[1].id;
    expect(copyId).toMatch(/^x--[0-9a-f]{8}$/);
    expect(mergedState.docs.map((d) => d.title).sort()).toEqual(['爱与今天', '爱与今天--2']);
    expect(storedState(server).docs).toHaveLength(2);

    const second = await syncNow(CFG, mergedState, 'both');
    expect(second.kind).toBe('noop');
    expect(storedState(server).docs).toHaveLength(2);
  });

  it('PUT 遇到 412 时重新拉取并再次合并重试', async () => {
    const server = installServer({
      body: envelope(makeState({ docs: [makeDoc('b', '云端 B')] })),
    });
    let injected = false;
    server.onPut = (srv) => {
      if (injected) return null;
      injected = true;
      // 模拟其他设备刚好写入 C
      srv.body = envelope(makeState({ docs: [makeDoc('b', '云端 B'), makeDoc('c', '云端 C')] }), 2);
      srv.etag = '"2"';
      return new Response(null, { status: 412 });
    };

    const local = makeState({ docs: [makeDoc('a', '本地 A')] });
    const result = await syncNow(CFG, local, 'both');
    expect(result.kind).toBe('merged');
    expect(resultState(result).docs.map((d) => d.id).sort()).toEqual(['a', 'b', 'c']);
    expect(server.puts).toBe(2);
    expect(storedState(server).docs.map((d) => d.id).sort()).toEqual(['a', 'b', 'c']);
  });

  it('连续 412 超过重试次数抛出 precondition 错误', async () => {
    const server = installServer({
      body: envelope(makeState({ docs: [makeDoc('b', '云端 B')] })),
    });
    server.onPut = () => new Response(null, { status: 412 });

    await expect(
      syncNow(CFG, makeState({ docs: [makeDoc('a', '本地 A')] }), 'both')
    ).rejects.toMatchObject({ name: 'SyncError', code: 'precondition' });
    expect(server.puts).toBe(3);
  });

  it('pull 方向用云端覆盖本地并保存本地备份', async () => {
    installServer({
      body: envelope(makeState({ docs: [makeDoc('b', '云端 B')] })),
    });
    const result = await syncNow(CFG, makeState({ docs: [makeDoc('a', '本地 A')] }), 'pull');
    expect(result.kind).toBe('pulled');
    expect(resultState(result).docs.map((d) => d.id)).toEqual(['b']);
    expect(idbData.has('backup')).toBe(true);
  });

  it('push 方向用本地覆盖云端', async () => {
    const server = installServer({
      body: envelope(makeState({ docs: [makeDoc('b', '云端 B')] })),
    });
    const result = await syncNow(CFG, makeState({ docs: [makeDoc('a', '本地 A')] }), 'push');
    expect(result.kind).toBe('pushed');
    expect(storedState(server).docs.map((d) => d.id)).toEqual(['a']);
  });

  it('非法 WebDAV 地址在发请求前拒绝', async () => {
    await expect(syncNow({ ...CFG, url: 'not-a-url' }, makeState(), 'both')).rejects.toBeInstanceOf(
      SyncError
    );
  });
});
