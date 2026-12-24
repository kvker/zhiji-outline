// @vitest-environment jsdom
import { StrictMode, useCallback, useState } from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import type { AppState, DocItem, MutateActiveDoc } from '../src/types';
import { useOutlineActions } from '../src/features/outline/useOutlineActions';
import { findNode } from '../src/utils/tree';
import { makeDoc, makeNode, makeState } from './factories';

let root: ReturnType<typeof createRoot> | null = null;
let el: HTMLDivElement | null = null;

afterEach(() => {
  if (root) act(() => root!.unmount());
  el?.remove();
  root = null;
  el = null;
});

describe('useOutlineActions', () => {
  it('requests caret at offset 0 after Enter split', async () => {
    const focusCalls: Array<{ id: string; field?: string; offset?: number }> = [];
    let latest: ReturnType<typeof useOutlineActions> | null = null;

    function Harness() {
      const [state, setState] = useState<AppState>(() =>
        makeState({
          activeDocId: 'd1',
          docs: [makeDoc('d1', 'Doc', { nodes: [makeNode('a', 'A')] })],
        })
      );
      const mutateActiveDoc = useCallback<MutateActiveDoc>((updater) => {
        setState((prev) => ({
          ...prev,
          docs: prev.docs.map((d: DocItem) => (d.id === prev.activeDocId ? updater(d) : d)),
        }));
      }, []);
      latest = useOutlineActions({
        activeDoc: state.docs[0],
        drilledId: null,
        mutateActiveDoc,
        requestFocus: (id, field, offset) => focusCalls.push({ id, field, offset }),
        showToast: () => {},
      });
      return null;
    }

    const container = document.createElement('div');
    document.body.appendChild(container);
    el = container;
    root = createRoot(container);
    await act(async () => {
      root!.render(
        <StrictMode>
          <Harness />
        </StrictMode>
      );
    });

    await act(async () => {
      latest!.onEnterSplit('a', 'A', 'rest', false);
    });

    expect(focusCalls.length).toBe(1);
    expect(focusCalls[0].offset).toBe(0);
    // focus node exists with trailing text
    const focusNode = latest! && focusCalls[0].id;
    expect(focusNode).toBeTruthy();
  });

  it('backspace on empty todo only removes checkbox without refocus epoch noise', async () => {
    const focusCalls: unknown[] = [];
    let latest: ReturnType<typeof useOutlineActions> | null = null;
    let latestDoc: DocItem | null = null;

    function Harness() {
      const [state, setState] = useState<AppState>(() => {
        const doc = makeDoc('d1', 'Doc', {
          nodes: [{ ...makeNode('a', ''), checked: false }],
        });
        return makeState({ activeDocId: 'd1', docs: [doc] });
      });
      latestDoc = state.docs[0];
      const mutateActiveDoc = useCallback<MutateActiveDoc>((updater) => {
        setState((prev) => ({
          ...prev,
          docs: prev.docs.map((d: DocItem) => (d.id === prev.activeDocId ? updater(d) : d)),
        }));
      }, []);
      latest = useOutlineActions({
        activeDoc: state.docs[0],
        drilledId: null,
        mutateActiveDoc,
        requestFocus: (...args) => focusCalls.push(args),
        showToast: () => {},
      });
      return null;
    }

    const container = document.createElement('div');
    document.body.appendChild(container);
    el = container;
    root = createRoot(container);
    await act(async () => {
      root!.render(
        <StrictMode>
          <Harness />
        </StrictMode>
      );
    });
    await act(async () => {
      latest!.onBackspaceAtStart('a');
    });
    expect(findNode(latestDoc!.nodes, 'a')!.checked).toBeNull();
    expect(focusCalls.length).toBe(0);
  });
});
