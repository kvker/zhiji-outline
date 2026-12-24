import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, WheelEvent as ReactWheelEvent } from 'react';
import type { MindmapStructureConfig, OutlineNode } from '../../types';
import type { MindmapThemePalette } from '../../data/mindmapPresets';
import {
  computeMindmapLayout,
  type LayoutBox,
  type NodeSize,
} from '../../components/mindmap/layout';

export interface MindmapCanvasParams {
  docId: string;
  drilledId: string | null;
  rootTitle: string;
  rootChildren: OutlineNode[];
  structure: MindmapStructureConfig;
  palette: MindmapThemePalette;
  editingId: string | null;
}

export interface PanPoint {
  x: number;
  y: number;
}

/** Canvas layout measurement + pan/zoom viewport + auto-fit orchestration. */
export function useMindmapCanvas({
  docId,
  drilledId,
  rootTitle,
  rootChildren,
  structure,
  palette,
  editingId,
}: MindmapCanvasParams) {
  const stageRef = useRef<HTMLDivElement>(null);
  const nodeElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const [measuredSizes, setMeasuredSizes] = useState<Record<string, NodeSize>>({});
  const lastCenteredKeyRef = useRef<string>('');

  const [pan, setPan] = useState<PanPoint>({ x: 0, y: 0 });
  const [scale, setScale] = useState(1);
  const [panning, setPanning] = useState(false);
  const panOrigin = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const { boxes, edges, bounds, subtreeBounds } = useMemo(
    () => computeMindmapLayout(rootTitle, rootChildren, structure, palette, measuredSizes),
    [rootTitle, rootChildren, structure, palette, measuredSizes]
  );

  const measureAllNodes = useCallback(() => {
    setMeasuredSizes((prev) => {
      let changed = false;
      const next: Record<string, NodeSize> = { ...prev };
      for (const [id, el] of nodeElsRef.current.entries()) {
        const w = Math.ceil(el.offsetWidth);
        const h = Math.ceil(el.offsetHeight);
        if (w > 8 && h > 8) {
          const old = prev[id];
          if (!old || Math.abs(old.w - w) > 1 || Math.abs(old.h - h) > 1) {
            next[id] = { w, h };
            changed = true;
          }
        }
      }
      return changed ? next : prev;
    });
  }, []);

  useLayoutEffect(() => {
    measureAllNodes();
  }, [rootTitle, rootChildren, structure.family, structure.nodeShape, palette.id, editingId, measureAllNodes]);

  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measureAllNodes());
    for (const el of nodeElsRef.current.values()) ro.observe(el);
    return () => ro.disconnect();
  }, [boxes.length, measureAllNodes]);

  const boxById = useMemo(() => {
    const m = new Map<string, LayoutBox>();
    for (const b of boxes) m.set(b.id, b);
    return m;
  }, [boxes]);

  const centerView = useCallback(
    (fit = false) => {
      const stage = stageRef.current;
      if (!stage) return;
      const sw = stage.clientWidth;
      const sh = stage.clientHeight;
      const contentW = Math.max(200, bounds.maxX - bounds.minX);
      const contentH = Math.max(160, bounds.maxY - bounds.minY);
      const nextScale = fit
        ? Math.max(0.3, Math.min(1.05, Math.min((sw - 140) / contentW, (sh - 170) / contentH)))
        : 1;
      const cx = (bounds.minX + bounds.maxX) / 2;
      const cy = (bounds.minY + bounds.maxY) / 2;
      setScale(Number(nextScale.toFixed(2)));
      setPan({
        x: sw / 2 - cx * nextScale,
        y: sh / 2 - cy * nextScale - 16,
      });
    },
    [bounds]
  );

  const centerKey = `${docId}|${drilledId || ''}|${structure.family}`;
  useLayoutEffect(() => {
    if (lastCenteredKeyRef.current === centerKey) return;
    if (boxes.length > 0 && !measuredSizes['ROOT']) return;
    lastCenteredKeyRef.current = centerKey;
    centerView(true);
  }, [centerKey, measuredSizes, boxes.length, centerView]);

  const beginPan = useCallback(
    (e: ReactPointerEvent) => {
      setPanning(true);
      panOrigin.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
    },
    [pan.x, pan.y]
  );

  const movePan = useCallback((e: ReactPointerEvent) => {
    if (!panOrigin.current) return;
    setPan({
      x: panOrigin.current.panX + (e.clientX - panOrigin.current.x),
      y: panOrigin.current.panY + (e.clientY - panOrigin.current.y),
    });
  }, []);

  const endPan = useCallback(() => {
    setPanning(false);
    panOrigin.current = null;
  }, []);

  const handleWheel = useCallback((e: ReactWheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      setScale((s) =>
        Math.max(0.3, Math.min(2.5, Number((s + (e.deltaY < 0 ? 0.08 : -0.08)).toFixed(2))))
      );
    } else {
      setPan((p) => ({ x: p.x - e.deltaX, y: p.y - e.deltaY }));
    }
  }, []);

  return {
    stageRef,
    nodeElsRef,
    measuredSizes,
    measureAllNodes,
    pan,
    setPan,
    scale,
    setScale,
    panning,
    panOrigin,
    boxes,
    edges,
    bounds,
    subtreeBounds,
    boxById,
    centerView,
    beginPan,
    movePan,
    endPan,
    handleWheel,
  };
}
