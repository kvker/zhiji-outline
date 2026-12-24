import { useEffect, useRef, useState } from 'react';
import type React from 'react';
import type { DragTarget, OutlineNode } from '../../types';
import { countSubtreeNodes, stripHtml } from '../../utils/tree';
import { computeDropTarget, type DragRowRect } from './dragTarget';

export interface OutlineDragState {
  nodeId: string;
  label: string;
  subtreeCount: number;
  pointerX: number;
  pointerY: number;
  target: DragTarget | null;
}

export interface OutlineDragParams {
  rowRefs: React.RefObject<Map<string, HTMLDivElement>>;
  onMoveDrag: (dragId: string, targetId: string, position: 'before' | 'after' | 'child') => void;
  onSelectDrill: (nodeId: string | null) => void;
}

/** Bullet drag-to-reorder pointer orchestration for the outline. */
export function useOutlineDrag({ rowRefs, onMoveDrag, onSelectDrill }: OutlineDragParams) {
  const [dragState, setDragState] = useState<OutlineDragState | null>(null);
  const dragOriginRef = useRef<{
    nodeId: string;
    startX: number;
    startY: number;
    active: boolean;
    label: string;
    subtreeCount: number;
  } | null>(null);

  const beginDrag = (e: React.PointerEvent, node: OutlineNode) => {
    if (e.button !== 0) return;
    e.preventDefault();
    dragOriginRef.current = {
      nodeId: node.id,
      startX: e.clientX,
      startY: e.clientY,
      active: false,
      label: stripHtml(node.html) || '未命名主题',
      subtreeCount: countSubtreeNodes(node),
    };
  };

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const origin = dragOriginRef.current;
      if (!origin) return;
      const dist = Math.hypot(e.clientX - origin.startX, e.clientY - origin.startY);
      if (!origin.active && dist < 6) return;
      origin.active = true;
      const rows: DragRowRect[] = [...(rowRefs.current?.entries() || [])].map(([id, el]) => ({
        id,
        rect: el.getBoundingClientRect(),
      }));
      const target = computeDropTarget(rows, e.clientX, e.clientY, origin.nodeId);
      setDragState({
        nodeId: origin.nodeId,
        label: origin.label,
        subtreeCount: origin.subtreeCount,
        pointerX: e.clientX,
        pointerY: e.clientY,
        target,
      });
    };

    const onPointerUp = () => {
      const origin = dragOriginRef.current;
      dragOriginRef.current = null;
      if (!origin) return;
      if (!origin.active) {
        onSelectDrill(origin.nodeId);
        return;
      }
      setDragState((curr) => {
        if (curr?.target) {
          onMoveDrag(curr.nodeId, curr.target.targetId, curr.target.position);
        }
        return null;
      });
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [onMoveDrag, onSelectDrill, rowRefs]);

  return { dragState, beginDrag };
}
