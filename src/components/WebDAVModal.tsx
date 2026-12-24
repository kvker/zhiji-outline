import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  DownloadCloud,
  Loader2,
  RefreshCw,
  Save,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  loadSyncConfig,
  loadSyncMeta,
  normalizeConfig,
  saveSyncConfig,
  syncNow,
  testWebDAVConnection,
  type SyncMeta,
  type WebDAVConfig,
} from '../webdavSync';
import type { AppState } from '../types';

const DEFAULT_CONFIG: WebDAVConfig = {
  url: '',
  username: '',
  password: '',
  dir: 'caihe',
  autoSync: true,
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '9px 11px',
  borderRadius: 8,
  border: '1px solid var(--border-light)',
  background: 'var(--bg-canvas)',
  color: 'var(--text-strong)',
  fontSize: 13.5,
  outline: 'none',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 12.5,
  color: 'var(--text-muted)',
  marginBottom: 5,
};

const btnBase: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 6,
  padding: '8px 13px',
  borderRadius: 8,
  border: '1px solid var(--border-light)',
  background: 'var(--bg-canvas)',
  color: 'var(--text-strong)',
  fontSize: 13,
  fontWeight: 500,
  cursor: 'pointer',
};

function formatTime(ts: number | null): string {
  if (!ts) return '尚未同步';
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export const WebDAVModal: React.FC<{
  getState: () => AppState;
  onApplyRemote: (state: AppState) => void;
  onConfigChange: (cfg: WebDAVConfig | null) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}> = ({ getState, onApplyRemote, onConfigChange, onClose, onToast }) => {
  const [config, setConfig] = useState<WebDAVConfig>(DEFAULT_CONFIG);
  const [loaded, setLoaded] = useState(false);
  const [meta, setMeta] = useState<SyncMeta | null>(null);
  const [busy, setBusy] = useState<'' | 'test' | 'sync' | 'push' | 'pull' | 'save'>('');
  const [message, setMessage] = useState<{ kind: 'ok' | 'error' | 'warn' | 'info'; text: string } | null>(null);
  const [conflict, setConflict] = useState(false);

  const refreshMeta = async () => {
    try {
      setMeta(await loadSyncMeta());
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    let alive = true;
    loadSyncConfig()
      .then((cfg) => {
        if (!alive) return;
        if (cfg) setConfig(cfg);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
    refreshMeta();
    return () => {
      alive = false;
    };
  }, []);

  const update = (patch: Partial<WebDAVConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const persist = async (): Promise<WebDAVConfig> => {
    const normalized = await saveSyncConfig(config);
    setConfig(normalized);
    onConfigChange(normalized);
    await refreshMeta();
    return normalized;
  };

  const handleTest = async () => {
    setBusy('test');
    setMessage({ kind: 'info', text: '正在连接 WebDAV…' });
    try {
      const text = await testWebDAVConnection(config);
      setMessage({ kind: 'ok', text });
    } catch (err) {
      setMessage({ kind: 'error', text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy('');
    }
  };

  const handleSave = async () => {
    if (!config.url.trim()) {
      setMessage({ kind: 'error', text: '请先填写 WebDAV 地址' });
      return;
    }
    setBusy('save');
    try {
      await persist();
      setMessage({ kind: 'ok', text: '已保存云同步设置' });
      onToast('已保存云同步设置');
    } catch (err) {
      setMessage({ kind: 'error', text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy('');
    }
  };

  const handleSync = async () => {
    if (!config.url.trim()) {
      setMessage({ kind: 'error', text: '请先填写 WebDAV 地址' });
      return;
    }
    setBusy('sync');
    setConflict(false);
    setMessage({ kind: 'info', text: '正在同步…' });
    try {
      const cfg = await persist();
      const result = await syncNow(cfg, getState(), 'both');
      await refreshMeta();
      if (result.kind === 'conflict') {
        setConflict(true);
        setMessage({ kind: 'warn', text: '本地和云端都有修改，请选择保留哪一边：' });
      } else if ((result.kind === 'pulled' || result.kind === 'merged') && result.state) {
        onApplyRemote(result.state);
        setMessage({ kind: 'ok', text: result.message });
        onToast(result.message);
      } else {
        setMessage({ kind: 'ok', text: result.message });
        onToast(result.message);
      }
    } catch (err) {
      setMessage({ kind: 'error', text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy('');
    }
  };

  const handleForce = async (direction: 'push' | 'pull') => {
    setBusy(direction);
    setMessage({ kind: 'info', text: direction === 'push' ? '正在覆盖云端…' : '正在拉取云端数据…' });
    try {
      const cfg = await persist();
      const result = await syncNow(cfg, getState(), direction);
      await refreshMeta();
      if ((result.kind === 'pulled' || result.kind === 'merged') && result.state) {
        onApplyRemote(result.state);
      }
      setConflict(false);
      setMessage({ kind: 'ok', text: result.message });
      onToast(result.message);
    } catch (err) {
      setMessage({ kind: 'error', text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className="modal-card"
        data-testid="webdav-modal"
        style={{ width: 'min(560px, 94vw)', maxHeight: '90vh', overflowY: 'auto' }}
      >
        <div className="modal-header">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <Cloud size={17} strokeWidth={1.7} />
            云同步（WebDAV）
          </span>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.65, marginBottom: 14 }}>
            本地数据仍保存在浏览器 IndexedDB；配置 WebDAV 后，会自动把笔记同步到你的 WebDAV 目录（默认
            <code style={{ margin: '0 3px' }}>caihe/note-data.json</code>）。每次同步会把云端与本地做**不丢数据的合并**：两边新增的文档都保留，同名文档后加入的自动追加「--2」「--3」后缀，重名/版本差异留着由你手动清理；不会强制用一边覆盖另一边。
          </div>

          {!loaded ? (
            <div style={{ padding: '20px 0', textAlign: 'center', color: 'var(--text-muted)' }}>
              <Loader2 size={18} className="spin" /> 加载配置…
            </div>
          ) : (
            <>
              <div style={{ display: 'grid', gap: 12 }}>
                <div>
                  <label style={labelStyle} htmlFor="webdav-url">WebDAV 地址</label>
                  <input
                    id="webdav-url"
                    data-testid="webdav-url"
                    style={inputStyle}
                    value={config.url}
                    placeholder="https://example.com/dav/"
                    onChange={(e) => update({ url: e.target.value })}
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={labelStyle} htmlFor="webdav-user">用户名</label>
                    <input
                      id="webdav-user"
                      data-testid="webdav-user"
                      style={inputStyle}
                      value={config.username}
                      autoComplete="username"
                      onChange={(e) => update({ username: e.target.value })}
                    />
                  </div>
                  <div>
                    <label style={labelStyle} htmlFor="webdav-pass">密码 / 应用密码</label>
                    <input
                      id="webdav-pass"
                      data-testid="webdav-pass"
                      type="password"
                      style={inputStyle}
                      value={config.password}
                      autoComplete="current-password"
                      onChange={(e) => update({ password: e.target.value })}
                    />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 12, alignItems: 'end' }}>
                  <div>
                    <label style={labelStyle} htmlFor="webdav-dir">云端目录</label>
                    <input
                      id="webdav-dir"
                      data-testid="webdav-dir"
                      style={inputStyle}
                      value={config.dir}
                      placeholder="caihe"
                      onChange={(e) => update({ dir: e.target.value })}
                    />
                  </div>
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 7,
                      padding: '9px 2px',
                      fontSize: 13,
                      color: 'var(--text-strong)',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={config.autoSync}
                      onChange={(e) => update({ autoSync: e.target.checked })}
                    />
                    自动同步（关闭后仅手动同步）
                  </label>
                </div>
              </div>

              <div
                style={{
                  marginTop: 14,
                  fontSize: 12,
                  color: 'var(--text-muted)',
                  lineHeight: 1.6,
                  background: 'var(--bg-canvas)',
                  border: '1px solid var(--border-light)',
                  borderRadius: 8,
                  padding: '8px 10px',
                }}
              >
                凭据只保存在本浏览器（IndexedDB 的 <code>cailian_sync</code>），不会上传到笔记里。浏览器直连 WebDAV 需要服务器允许跨域（CORS）；若直连失败请换用支持 CORS 的 WebDAV 或等待后续代理设置。
              </div>

              {message && (
                <div
                  data-testid="webdav-message"
                  style={{
                    marginTop: 12,
                    fontSize: 13,
                    lineHeight: 1.55,
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 7,
                    color:
                      message.kind === 'error'
                        ? '#c0392b'
                        : message.kind === 'warn'
                          ? '#b9770e'
                          : message.kind === 'ok'
                            ? '#1e8449'
                            : 'var(--text-muted)',
                  }}
                >
                  {message.kind === 'error' || message.kind === 'warn' ? (
                    <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                  ) : message.kind === 'ok' ? (
                    <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                  ) : (
                    <Loader2 size={15} className="spin" style={{ flexShrink: 0, marginTop: 2 }} />
                  )}
                  <span>{message.text}</span>
                </div>
              )}

              {conflict && (
                <div
                  style={{
                    marginTop: 12,
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 10,
                  }}
                >
                  <button
                    type="button"
                    style={{ ...btnBase, borderColor: '#c0392b55' }}
                    disabled={Boolean(busy)}
                    onClick={() => void handleForce('push')}
                  >
                    <UploadCloud size={15} />
                    用本地覆盖云端
                  </button>
                  <button
                    type="button"
                    style={{ ...btnBase, borderColor: '#1e844955' }}
                    disabled={Boolean(busy)}
                    onClick={() => void handleForce('pull')}
                  >
                    <DownloadCloud size={15} />
                    用云端覆盖本地
                  </button>
                </div>
              )}

              <div style={{ marginTop: 16, display: 'flex', flexWrap: 'wrap', gap: 9 }}>
                <button
                  type="button"
                  style={btnBase}
                  disabled={Boolean(busy)}
                  onClick={() => void handleTest()}
                >
                  {busy === 'test' ? <Loader2 size={15} className="spin" /> : <RefreshCw size={15} />}
                  测试连接
                </button>
                <button
                  type="button"
                  style={btnBase}
                  disabled={Boolean(busy)}
                  onClick={() => void handleSave()}
                >
                  {busy === 'save' ? <Loader2 size={15} className="spin" /> : <Save size={15} />}
                  保存设置
                </button>
                <button
                  type="button"
                  style={{ ...btnBase, background: 'var(--accent)', color: '#fff', borderColor: 'transparent' }}
                  disabled={Boolean(busy)}
                  onClick={() => void handleSync()}
                >
                  {busy === 'sync' ? <Loader2 size={15} className="spin" /> : <RefreshCw size={15} />}
                  立即同步
                </button>
              </div>

              <div style={{ marginTop: 14, display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-muted)' }}>
                <span>
                  上次同步：{formatTime(meta?.lastSyncedAt || null)}
                  {meta?.pendingLocal ? ' · 有离线修改待上传' : ''}
                </span>
                {meta?.deviceId && <span title={meta.deviceId}>设备：{meta.deviceId.slice(0, 8)}</span>}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
