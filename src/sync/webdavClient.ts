import {
  SyncError,
  FORMAT,
  REMOTE_FILE,
  normalizeConfig,
  type RemoteEnvelope,
  type WebDAVConfig,
} from './model';
import { hashState } from './hash';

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

async function request(
  cfg: WebDAVConfig,
  url: string,
  init: RequestInit = {},
  timeoutMs = 25000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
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
    clearTimeout(timer);
  }
}

function checkAuthOrThrow(res: Response): void {
  if (res.status === 401 || res.status === 403) {
    throw new SyncError(`认证失败（${res.status}），请检查用户名/应用密码`);
  }
}

async function ensureDir(cfg: WebDAVConfig): Promise<void> {
  const segments = cfg.dir.split('/').filter(Boolean);
  let prefix = '';
  for (const seg of segments) {
    prefix = prefix ? `${prefix}/${seg}` : seg;
    const url = `${cfg.url}${encodePath(prefix)}/`;
    const res = await request(cfg, url, { method: 'MKCOL' });
    checkAuthOrThrow(res);
    if (![200, 201, 204, 405, 301].includes(res.status)) {
      const text = await res.text().catch(() => '');
      throw new SyncError(`创建云端目录失败（HTTP ${res.status}）${text ? `：${text.slice(0, 120)}` : ''}`, 'mkcol');
    }
  }
}

export async function getRemote(
  cfg: WebDAVConfig
): Promise<{
  exists: boolean;
  envelope?: RemoteEnvelope;
  etag: string | null;
  hash?: string;
}> {
  const res = await request(cfg, fileUrl(cfg, REMOTE_FILE), { method: 'GET' });
  checkAuthOrThrow(res);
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

export async function putRemote(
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
  checkAuthOrThrow(res);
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
  checkAuthOrThrow(res);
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
    checkAuthOrThrow(put);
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
