import { useCallback, useRef, useState } from 'react';
import type { DocItem } from '../../types';
import { cloneTree } from '../../utils/tree';
import { pushBounded, type UndoEntry } from './undoHistory';

export interface UndoTakeResult {
  title: string;
  nodes: DocItem['nodes'];
}

/** Per-document undo/redo stacks with bounded history. */
export function useUndoHistory(activeDoc: DocItem) {
  const undoMapRef = useRef<Map<string, UndoEntry[]>>(new Map());
  const redoMapRef = useRef<Map<string, UndoEntry[]>>(new Map());
  const [, setHistoryVersion] = useState(0);

  const pushUndoSnapshot = useCallback((doc: DocItem) => {
    const stack = undoMapRef.current.get(doc.id) || [];
    undoMapRef.current.set(doc.id, pushBounded(stack, { title: doc.title, nodes: cloneTree(doc.nodes) }));
    redoMapRef.current.set(doc.id, []);
    setHistoryVersion((v) => v + 1);
  }, []);

  const takeUndo = useCallback((): UndoTakeResult | null => {
    const stack = undoMapRef.current.get(activeDoc.id);
    if (!stack || stack.length === 0) return null;
    const prev = stack.pop()!;
    const redoStack = redoMapRef.current.get(activeDoc.id) || [];
    redoStack.push({ title: activeDoc.title, nodes: cloneTree(activeDoc.nodes) });
    redoMapRef.current.set(activeDoc.id, redoStack);
    setHistoryVersion((v) => v + 1);
    return prev;
  }, [activeDoc]);

  const takeRedo = useCallback((): UndoTakeResult | null => {
    const redoStack = redoMapRef.current.get(activeDoc.id);
    if (!redoStack || redoStack.length === 0) return null;
    const next = redoStack.pop()!;
    const undoStack = undoMapRef.current.get(activeDoc.id) || [];
    undoStack.push({ title: activeDoc.title, nodes: cloneTree(activeDoc.nodes) });
    undoMapRef.current.set(activeDoc.id, undoStack);
    setHistoryVersion((v) => v + 1);
    return next;
  }, [activeDoc]);

  return {
    pushUndoSnapshot,
    takeUndo,
    takeRedo,
    canUndo: (undoMapRef.current.get(activeDoc.id)?.length || 0) > 0,
    canRedo: (redoMapRef.current.get(activeDoc.id)?.length || 0) > 0,
  };
}
