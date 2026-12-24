// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppState } from '../src/types';
import { makeDoc, makeState } from './factories';

const mocks = vi.hoisted(() => ({
  loadSyncConfig: vi.fn(),
  markPendingLocal: vi.fn(async () => undefined),
  syncNow: vi.fn(),
}));

vi.mock('../src/sync/webdavStore', () => ({
  loadSyncConfig: mocks.loadSyncConfig,
  markPendingLocal: mocks.markPendingLocal,
}));
vi.mock('../src/sync/engine', () => ({
  syncNow: mocks.syncNow,
}));

import { useWebDAVSync } from '../src/sync/useWebDAVSync';

const CFG = {
  url: 'https://dav.test/dav/',
  username: 'files',
  password: 'pw',
  dir: 'caihe',
  autoSync: true,
};

interface RenderOptions {
  hydrated?: boolean;
  state?: AppState;
  config?: typeof CFG | null;
}

function setup() {
  let latest: ReturnType<typeof useWebDAVSync> | null = null;
  const applied: AppState[] = [];
  const toasts: string[] = [];
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);

  function Harness(props: { hydrated: boolean; state: AppState }) {
    latest = useWebDAVSync({
      hydrated: props.hydrated,
      state: props.state,
      onToast: (msg) => toasts.push(msg),
      applyState: (remote) => applied.push(remote),
    });
    return null;
  }

  async function render(opts: RenderOptions = {}) {
    const hydrated = opts.hydrated ?? true;
    const state = opts.state ?? makeState({ docs: [makeDoc('a', 'A')] });
    mocks.loadSyncConfig.mockResolvedValueOnce(opts.config === undefined ? CFG : opts.config);
    await act(async () => {
      root.render(<Harness hydrated={hydrated} state={state} />);
    });
    await act(async () => {
      await Promise.resolve();
    });
    return {
      rerender: async (next: { hydrated?: boolean; state: AppState }) => {
        await act(async () => {
          root.render(
            <Harness hydrated={next.hydrated ?? hydrated} state={next.state} />
          );
        });
      },
    };
  }

  return {
    render,
    applied,
    toasts,
    get current() {
      if (!latest) throw new Error('hook not rendered');
      return latest;
    },
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

let mounted: ReturnType<typeof setup> | null = null;

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  mocks.syncNow.mockResolvedValue({ kind: 'noop', message: 'ok' });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  mounted?.unmount();
  mounted = null;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('useWebDAVSync', () => {
  it('加载配置后：首次拉取 1.5s、本地推送 2.2s、周期轮询 30s', async () => {
    const h = (mounted = setup());
    const rendered = await h.render();

    expect(h.current.syncConfig).toEqual(CFG);
    expect(mocks.syncNow).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1499);
    });
    expect(mocks.syncNow).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(mocks.syncNow).toHaveBeenCalledTimes(1);
    const firstCallState = mocks.syncNow.mock.calls[0][1] as AppState;
    expect(firstCallState.docs[0].id).toBe('a');

    // 30s 周期轮询继续触发
    mocks.syncNow.mockClear();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30000);
    });
    expect(mocks.syncNow.mock.calls.length).toBeGreaterThanOrEqual(1);

    // 本地编辑后 2.2s 触发推送
    mocks.syncNow.mockClear();
    await rendered.rerender({ hydrated: true, state: makeState({ docs: [makeDoc('b', 'B')] }) });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2199);
    });
    expect(mocks.syncNow).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(mocks.syncNow).toHaveBeenCalledTimes(1);
  });

  it('云端合并结果通过 applyState 应用并提示', async () => {
    const h = (mounted = setup());
    const remote = makeState({ docs: [makeDoc('r', '远端')] });
    mocks.syncNow.mockResolvedValue({ kind: 'merged', message: 'ok', state: remote });
    await h.render();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });
    expect(h.applied).toHaveLength(1);
    expect(h.applied[0].docs[0].id).toBe('r');
    expect(h.toasts).toContain('已合并云端与本地数据');
  });

  it('离线时只标记 pendingLocal，恢复联网后立即同步', async () => {
    const onLine = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    const h = (mounted = setup());
    await h.render();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(mocks.markPendingLocal).toHaveBeenCalled();
    expect(mocks.syncNow).not.toHaveBeenCalled();

    onLine.mockReturnValue(true);
    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await Promise.resolve();
    });
    expect(mocks.syncNow).toHaveBeenCalledTimes(1);
  });

  it('自动同步关闭时不拉取不推送也不标记 pendingLocal', async () => {
    const h = (mounted = setup());
    await h.render({ config: { ...CFG, autoSync: false } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60000);
    });
    expect(mocks.syncNow).not.toHaveBeenCalled();
    expect(mocks.markPendingLocal).not.toHaveBeenCalled();
  });

  it('卸载后清理定时器，不再触发同步', async () => {
    const h = setup();
    await h.render();
    h.unmount();
    mounted = null;
    mocks.syncNow.mockClear();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(120000);
    });
    expect(mocks.syncNow).not.toHaveBeenCalled();
  });
});
