import { useCallback, useEffect, useRef, useState } from 'react';
import { serializeNodesToClipboard } from '../../utils/clipboardPaste';
import { computeRangeSelectionIds, pickTopLevelSelected, stepIndex, type FlatRow } from './selection';

export interface OutlineSelectionParams {
  visibleFlat: FlatRow[];
  onBatchAction: (ids: string[], action: 'delete' | 'indent' | 'outdent' | 'todo' | 'highlight') => void;
  onToast: (msg: string) => void;
}

/** Multi-row selection state + keyboard/copy shortcuts. */
export function useOutlineSelection({ visibleFlat, onBatchAction, onToast }: OutlineSelectionParams) {
  const [selectedNodeIds, setSelectedNodeIds] = useState<Set<string>>(new Set());
  const multiAnchorRef = useRef<string | null>(null);
  const multiCursorRef = useRef<string | null>(null);

  const clearMultiSelect = useCallback(() => {
    setSelectedNodeIds(new Set());
    multiAnchorRef.current = null;
    multiCursorRef.current = null;
  }, []);

  useEffect(() => {
    if (selectedNodeIds.size < 2) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        clearMultiSelect();
        return;
      }
      if (e.key === 'Backspace' || e.key === 'Delete') {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        onBatchAction([...selectedNodeIds], 'delete');
        clearMultiSelect();
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        onBatchAction([...selectedNodeIds], e.shiftKey ? 'outdent' : 'indent');
      }
    };
    window.addEventListener('keydown', onKey);
    const onCopy = (e: ClipboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) return;
      const ordered = visibleFlat
        .filter((it) => selectedNodeIds.has(it.node.id))
        .map((it) => it.node);
      const topOnly = pickTopLevelSelected(ordered);
      if (topOnly.length === 0 || !e.clipboardData) return;
      e.preventDefault();
      const { html, plain } = serializeNodesToClipboard(topOnly);
      e.clipboardData.setData('text/html', html);
      e.clipboardData.setData('text/plain', plain);
      onToast(`已复制 ${topOnly.length} 条主题（含层级与格式）`);
    };
    window.addEventListener('copy', onCopy);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('copy', onCopy);
    };
  }, [selectedNodeIds, clearMultiSelect, onBatchAction, visibleFlat, onToast]);

  const extendMultiSelect = useCallback(
    (fromId: string, direction: -1 | 1) => {
      const anchor = multiAnchorRef.current || fromId;
      multiAnchorRef.current = anchor;
      const cursor = multiCursorRef.current || fromId;
      const curIdx = visibleFlat.findIndex((item) => item.node.id === cursor);
      const nextIdx = stepIndex(curIdx, direction, visibleFlat.length);
      const nextId = visibleFlat[nextIdx]?.node.id;
      if (!nextId) return;
      multiCursorRef.current = nextId;
      const nextSet = computeRangeSelectionIds(visibleFlat, anchor, nextId);
      if (nextSet.size === 0) return;
      window.getSelection()?.removeAllRanges();
      setSelectedNodeIds(nextSet);
    },
    [visibleFlat]
  );

  /** Shift+click range selection; uses the existing anchor or the focused node as fallback. */
  const selectRange = useCallback(
    (targetId: string, focusedNodeId?: string | null) => {
      const anchor = multiAnchorRef.current || focusedNodeId || targetId;
      multiAnchorRef.current = anchor;
      multiCursorRef.current = targetId;
      const s = computeRangeSelectionIds(visibleFlat, anchor, targetId);
      if (s.size > 0) {
        window.getSelection()?.removeAllRanges();
        setSelectedNodeIds(s);
      }
    },
    [visibleFlat]
  );

  return { selectedNodeIds, clearMultiSelect, extendMultiSelect, selectRange };
}
