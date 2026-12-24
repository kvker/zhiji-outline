import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { OutlineNode } from '../../types';
import { findNode } from '../../utils/tree';
import { inspectSelectionFormats } from '../../utils/richText';
import type { FloatToolbarState } from '../../components/FloatingFormatBar';

export interface FloatingFormatBarParams {
  docNodes: OutlineNode[];
  showHoverToolbar: boolean;
  editorRefs: RefObject<Map<string, HTMLDivElement>>;
  resetKey: string;
}

/** Tracks the current text selection inside outline rows and positions the floating format bar. */
export function useFloatingFormatBar({
  docNodes,
  showHoverToolbar,
  editorRefs,
  resetKey,
}: FloatingFormatBarParams) {
  const [floatBar, setFloatBar] = useState<FloatToolbarState | null>(null);
  const savedRangeRef = useRef<Range | null>(null);

  const refreshFloatingBar = useCallback(() => {
    if (!showHoverToolbar) {
      setFloatBar(null);
      return;
    }
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
      setFloatBar(null);
      return;
    }
    const text = sel.toString();
    if (!text.trim()) {
      setFloatBar(null);
      return;
    }
    const range = sel.getRangeAt(0);
    let matchedId: string | null = null;
    let matchedEl: HTMLDivElement | null = null;
    for (const [id, el] of editorRefs.current?.entries() || []) {
      if (el.contains(range.commonAncestorContainer)) {
        matchedId = id;
        matchedEl = el;
        break;
      }
    }
    if (!matchedId || !matchedEl) {
      setFloatBar(null);
      return;
    }
    const node = findNode(docNodes, matchedId);
    if (!node) {
      setFloatBar(null);
      return;
    }
    savedRangeRef.current = range.cloneRange();
    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;

    setFloatBar({
      nodeId: matchedId,
      top: Math.max(58, rect.top - 50),
      left: rect.left + rect.width / 2 - 240,
      formats: inspectSelectionFormats(matchedEl),
      heading: node.heading || 0,
      hasTodo: node.checked !== null && node.checked !== undefined,
      hasTable: Boolean(node.table),
    });
  }, [docNodes, showHoverToolbar, editorRefs]);

  useEffect(() => {
    setFloatBar(null);
  }, [resetKey]);

  useEffect(() => {
    const onSelChange = () => {
      requestAnimationFrame(refreshFloatingBar);
    };
    document.addEventListener('selectionchange', onSelChange);
    return () => document.removeEventListener('selectionchange', onSelChange);
  }, [refreshFloatingBar]);

  return { floatBar, setFloatBar, savedRangeRef, refreshFloatingBar };
}
