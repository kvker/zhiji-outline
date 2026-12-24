import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppState } from '../types';
import type { WebDAVConfig } from './model';
import { loadSyncConfig, markPendingLocal } from './webdavStore';
import { syncNow } from './engine';

interface UseWebDAVSyncOptions {
  hydrated: boolean;
  state: AppState;
  onToast: (msg: string) => void;
  /** 把合并/拉取到的云端状态写入应用与 IndexedDB，并刷新界面 */
  applyState: (remote: AppState) => void;
}

export function useWebDAVSync({
  hydrated,
  state,
  onToast,
  applyState,
}: UseWebDAVSyncOptions) {
  const [syncConfig, setSyncConfig] = useState<WebDAVConfig | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const syncConfigRef = useRef<WebDAVConfig | null>(syncConfig);
  syncConfigRef.current = syncConfig;
  const syncBusyRef = useRef(false);
  const syncPendingRef = useRef(false);
  const suppressNextSyncRef = useRef(false);
  const lastSyncErrorToastRef = useRef(0);
  const lastConflictToastRef = useRef(0);

  useEffect(() => {
    let alive = true;
    loadSyncConfig()
      .then((cfg) => {
        if (alive) setSyncConfig(cfg);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const applyRemoteState = useCallback((remote: AppState) => {
    suppressNextSyncRef.current = true;
    applyState(remote);
  }, [applyState]);

  const runSync = useCallback(async () => {
    const cfg = syncConfigRef.current;
    if (!cfg?.autoSync || !cfg.url) return;
    if (navigator.onLine === false) return;
    if (syncBusyRef.current) {
      syncPendingRef.current = true;
      return;
    }
    syncBusyRef.current = true;
    try {
      const result = await syncNow(cfg, stateRef.current, 'both');
      if ((result.kind === 'pulled' || result.kind === 'merged') && result.state) {
        applyRemoteState(result.state);
        onToast(result.kind === 'merged' ? '已合并云端与本地数据' : '云端已更新，已同步到本地');
      } else if (result.kind === 'conflict') {
        if (Date.now() - lastConflictToastRef.current > 60000) {
          lastConflictToastRef.current = Date.now();
          onToast('云端和本地都有修改，请到「更多 → 云同步」处理冲突');
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (Date.now() - lastSyncErrorToastRef.current > 60000) {
        lastSyncErrorToastRef.current = Date.now();
        onToast(`云同步失败：${msg}`);
      }
    } finally {
      syncBusyRef.current = false;
      if (syncPendingRef.current) {
        syncPendingRef.current = false;
        if (syncConfigRef.current?.autoSync) {
          window.setTimeout(() => {
            void runSyncRef.current();
          }, 1200);
        }
      }
    }
  }, [applyRemoteState, onToast]);
  const runSyncRef = useRef(runSync);
  runSyncRef.current = runSync;

  // 本地改动后推送到云端（离线时标记 pendingLocal，联网后合并推送）
  useEffect(() => {
    if (!hydrated || !syncConfig?.autoSync) return;
    if (suppressNextSyncRef.current) {
      suppressNextSyncRef.current = false;
      return;
    }
    if (navigator.onLine === false) {
      void markPendingLocal();
      return;
    }
    const timer = window.setTimeout(() => {
      void runSyncRef.current();
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [state, hydrated, syncConfig]);

  // 启动、聚焦、可见、联网与周期轮询时拉取并合并云端数据
  useEffect(() => {
    if (!hydrated || !syncConfig?.autoSync) return;
    const tick = () => {
      if (document.visibilityState === 'visible' && navigator.onLine !== false) {
        void runSyncRef.current();
      }
    };
    const first = window.setTimeout(tick, 1500);
    const interval = window.setInterval(tick, 30000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') tick();
    };
    window.addEventListener('focus', tick);
    window.addEventListener('online', tick);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(interval);
      window.removeEventListener('focus', tick);
      window.removeEventListener('online', tick);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [hydrated, syncConfig]);

  return { syncConfig, setSyncConfig, applyRemoteState };
}
