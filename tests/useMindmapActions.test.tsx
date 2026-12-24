// @vitest-environment jsdom
import { StrictMode, useCallback, useState } from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import type { AppState, DocItem } from '../src/types';
import { useMindmapActions } from '../src/features/mindmap/useMindmapActions';
import { findNode } from '../src/utils/tree';
import type { MutateActiveDoc } from '../src/types';
import { makeDoc, makeNode, makeState } from './factories';

let cleanupRoot: ReturnType<typeof createRoot> | null = null;
let cleanupEl: HTMLDivElement | null = null;

afterEach(() => {
  if (cleanupRoot) act(() => cleanupRoot!.unmount());
  cleanupEl?.remove();
  cleanupRoot = null;
  cleanupEl = null;
});

describe('useMindmapActions paste operations', () => {
  it('returns stable ids that match committed state under StrictMode', async () => {
    const toasts: string[] = [];
    let latest: ReturnType<typeof useMindmapActions> | null = null;
    const stateRef = { current: null as AppState | null };

    function Harness() {
      const [state, setState] = useState<AppState>(() =>
        makeState({
          activeDocId: 'd1',
          docs: [makeDoc('d1', 'Doc', { nodes: [makeNode('a', 'A', [makeNode('a1', 'A1')]), makeNode('b', 'B')] })],
        })
      );
      stateRef.current = state;
      const mutateActiveDoc = useCallback<MutateActiveDoc>((updater) => {
        setState((prev) => ({
          ...prev,
          docs: prev.docs.map((d: DocItem) =>
            d.id === prev.activeDocId ? { ...updater(d), updatedAt: Date.now() } : d
          ),
        }));
      }, []);
      latest = useMindmapActions({
        activeDoc: state.docs[0],
        state,
        mutateActiveDoc,
        setState,
        showToast: (msg) => toasts.push(msg),
      });
      return null;
    }

    const el = document.createElement('div');
    document.body.appendChild(el);
    cleanupEl = el;
    cleanupRoot = createRoot(el);
    await act(async () => {
      cleanupRoot!.render(
        <StrictMode>
          <Harness />
        </StrictMode>
      );
    });

    let subId = '';
    let nodesId: string | null = null;
    await act(async () => {
      subId = latest!.onPasteSubtree('a', makeNode('sub', 'S', [makeNode('s1', 'S1')]));
      nodesId = latest!.onPasteNodes('a', [makeNode('x', 'X'), makeNode('y', 'Y')]);
    });

    const committed = stateRef.current!.docs[0].nodes;
    expect(subId).toBeTruthy();
    expect(findNode(committed, subId)?.html).toBe('S');
    expect(findNode(findNode(committed, 'a')!.children, subId)).toBeTruthy();
    expect(findNode(committed, subId)!.children[0].html).toBe('S1');
    expect(nodesId).toBeTruthy();
    expect(findNode(committed, nodesId!)?.html).toBe('Y');
    expect(findNode(committed, 'a')!.children.map((c) => c.html)).toEqual(['A1', 'S', 'X', 'Y']);
    expect(toasts.some((t) => t.includes('已粘贴 2 条主题'))).toBe(true);
  });
});
