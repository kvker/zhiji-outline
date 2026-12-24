import type {
  MindmapLineStyle,
  MindmapStructureConfig,
  OutlineNode,
} from '../../types';
import type { MindmapThemePalette } from '../../data/mindmapPresets';
import { countSubtreeNodes, stripHtml } from '../../utils/tree';

export type NodeSize = { w: number; h: number };

export interface LayoutBox {
  id: string; // 'ROOT' or node.id
  isRoot: boolean;
  node?: OutlineNode;
  depth: number;
  side: 'left' | 'right' | 'center' | 'up' | 'down';
  /** Where the stem exits toward children (used for stem-mounted badge placement) */
  childDir: 'left' | 'right' | 'up' | 'down';
  x: number;
  y: number;
  w: number;
  h: number;
  parentId: string | null;
  hiddenChildrenCount: number;
}

export interface EdgePath {
  id: string;
  d: string;
  color: string;
  strokeWidth?: number;
}

export interface RectBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** First-paint fallback estimator before useLayoutEffect measures exact DOM box dimensions */
function fallbackEstimateSize(
  text: string,
  isRoot: boolean,
  depth: number,
  note?: string,
  imgCount = 0,
  hasExtraPrefix = false,
  tableRows = 0
): NodeSize {
  const clean = text || (isRoot ? '无标题文档' : '未命名主题');
  const fontSize = isRoot ? 18 : depth === 1 ? 15 : 14;
  let textPx = 0;
  for (const ch of clean) textPx += ch.charCodeAt(0) > 255 ? fontSize * 1.02 : fontSize * 0.56;
  const maxW = isRoot ? 360 : 300;
  const padX = (isRoot ? 60 : depth === 1 ? 40 : 26) + (hasExtraPrefix ? 24 : 0);
  let w = Math.max(isRoot ? 110 : 62, Math.min(maxW, Math.ceil(textPx + padX)));
  if (tableRows > 0) w = Math.max(w, 220);
  const usable = Math.max(60, w - padX);
  const lines = Math.max(1, Math.ceil(textPx / usable));
  let h = (isRoot ? 48 : depth === 1 ? 38 : 30) + (lines - 1) * (fontSize * 1.48);
  if (note) h += 24;
  if (imgCount > 0) h += 64;
  if (tableRows > 0) h += Math.min(4, tableRows) * 23 + 18;
  return { w: Math.round(w), h: Math.round(h) };
}

/**
 * horizontal bus-trunk / rounded bracket / organic curve fork
 */
function emitHorizontalFork(
  parentBox: LayoutBox,
  childBoxes: LayoutBox[],
  side: 'left' | 'right',
  lineStyle: MindmapLineStyle,
  color: string,
  edges: EdgePath[]
) {
  if (childBoxes.length === 0) return;
  const dir = side === 'right' ? 1 : -1;
  const px = side === 'right' ? parentBox.x + parentBox.w : parentBox.x;
  const py = parentBox.y + parentBox.h / 2;

  if (childBoxes.length === 1) {
    const c = childBoxes[0];
    const cx = side === 'right' ? c.x : c.x + c.w;
    const cy = c.y + c.h / 2;
    if (Math.abs(py - cy) < 1.5) {
      edges.push({ id: `${parentBox.id}-${c.id}`, d: `M ${px} ${py} L ${cx} ${py}`, color });
    } else if (lineStyle === 'curve') {
      const mx = px + (cx - px) * 0.5;
      edges.push({
        id: `${parentBox.id}-${c.id}`,
        d: `M ${px} ${py} C ${mx} ${py}, ${mx} ${cy}, ${cx} ${cy}`,
        color,
      });
    } else if (lineStyle === 'poly') {
      const fx = px + dir * Math.min(26, Math.abs(cx - px) * 0.5);
      edges.push({
        id: `${parentBox.id}-${c.id}`,
        d: `M ${px} ${py} L ${fx} ${py} L ${fx} ${cy} L ${cx} ${cy}`,
        color,
      });
    } else {
      const fx = px + dir * Math.min(26, Math.abs(cx - px) * 0.5);
      const r = Math.min(9, Math.abs(cx - fx) * 0.5, Math.abs(cy - py) / 2);
      const sy = cy > py ? 1 : -1;
      edges.push({
        id: `${parentBox.id}-${c.id}`,
        d: `M ${px} ${py} L ${fx - dir * r} ${py} Q ${fx} ${py} ${fx} ${py + sy * r} L ${fx} ${cy - sy * r} Q ${fx} ${cy} ${fx + dir * r} ${cy} L ${cx} ${cy}`,
        color,
      });
    }
    return;
  }

  const sorted = [...childBoxes].sort((a, b) => a.y + a.h / 2 - (b.y + b.h / 2));
  const firstCy = sorted[0].y + sorted[0].h / 2;
  const lastCy = sorted[sorted.length - 1].y + sorted[sorted.length - 1].h / 2;
  const nearestChildX =
    side === 'right'
      ? Math.min(...sorted.map((c) => c.x))
      : Math.max(...sorted.map((c) => c.x + c.w));
  const spanX = Math.abs(nearestChildX - px);

  if (lineStyle === 'curve') {
    const anchorX = px + dir * Math.min(18, spanX * 0.32);
    edges.push({ id: `${parentBox.id}-stem-${side}`, d: `M ${px} ${py} L ${anchorX} ${py}`, color });
    for (const c of sorted) {
      const cx = side === 'right' ? c.x : c.x + c.w;
      const cy = c.y + c.h / 2;
      const dx = Math.abs(cx - anchorX);
      const c1x = anchorX + dir * dx * 0.48;
      const c2x = anchorX + dir * dx * 0.42;
      edges.push({
        id: `${parentBox.id}-${c.id}`,
        d: `M ${anchorX} ${py} C ${c1x} ${py}, ${c2x} ${cy}, ${cx} ${cy}`,
        color,
      });
    }
    return;
  }

  // Stem from parent edge to vertical bus spine (room for collapse/add circle!)
  const forkX = px + dir * Math.min(28, spanX * 0.54);
  edges.push({ id: `${parentBox.id}-stem-${side}`, d: `M ${px} ${py} L ${forkX} ${py}`, color });

  if (lineStyle === 'poly') {
    // One razor-sharp vertical bus spine + horizontal arms
    edges.push({
      id: `${parentBox.id}-spine-${side}`,
      d: `M ${forkX} ${firstCy} L ${forkX} ${lastCy}`,
      color,
    });
    for (const c of sorted) {
      const cx = side === 'right' ? c.x : c.x + c.w;
      const cy = c.y + c.h / 2;
      edges.push({ id: `${parentBox.id}-${c.id}`, d: `M ${forkX} ${cy} L ${cx} ${cy}`, color });
    }
    return;
  }

  // 'round': ONLY top & bottom outer arms have smooth 10px quarter-arcs;
  // inner spine is straight and middle arms connect cleanly at 90° with zero S-wiggles!
  const armSpan = Math.abs(nearestChildX - forkX);
  const r = Math.min(10, armSpan * 0.55, (lastCy - firstCy) / 2);

  if (lastCy - firstCy > r * 2) {
    edges.push({
      id: `${parentBox.id}-spine-${side}`,
      d: `M ${forkX} ${firstCy + r} L ${forkX} ${lastCy - r}`,
      color,
    });
  }

  sorted.forEach((c, idx) => {
    const cx = side === 'right' ? c.x : c.x + c.w;
    const cy = c.y + c.h / 2;
    if (idx === 0) {
      edges.push({
        id: `${parentBox.id}-${c.id}`,
        d: `M ${forkX} ${cy + r} Q ${forkX} ${cy} ${forkX + dir * r} ${cy} L ${cx} ${cy}`,
        color,
      });
    } else if (idx === sorted.length - 1) {
      edges.push({
        id: `${parentBox.id}-${c.id}`,
        d: `M ${forkX} ${cy - r} Q ${forkX} ${cy} ${forkX + dir * r} ${cy} L ${cx} ${cy}`,
        color,
      });
    } else {
      edges.push({
        id: `${parentBox.id}-${c.id}`,
        d: `M ${forkX} ${cy} L ${cx} ${cy}`,
        color,
      });
    }
  });
}

/**
 * vertical bus-trunk / rounded bracket / curve fork (Org Down & Org Up Root->L1)
 */
function emitVerticalFork(
  parentBox: LayoutBox,
  childBoxes: LayoutBox[],
  dirY: 1 | -1,
  lineStyle: MindmapLineStyle,
  color: string,
  edges: EdgePath[]
) {
  if (childBoxes.length === 0) return;
  const px = parentBox.x + parentBox.w / 2;
  const py = dirY === 1 ? parentBox.y + parentBox.h : parentBox.y;

  if (childBoxes.length === 1) {
    const c = childBoxes[0];
    const cx = c.x + c.w / 2;
    const cy = dirY === 1 ? c.y : c.y + c.h;
    if (Math.abs(px - cx) < 1.5) {
      edges.push({ id: `${parentBox.id}-${c.id}`, d: `M ${px} ${py} L ${px} ${cy}`, color });
    } else {
      const my = (py + cy) / 2;
      const d =
        lineStyle === 'curve'
          ? `M ${px} ${py} C ${px} ${my}, ${cx} ${my}, ${cx} ${cy}`
          : `M ${px} ${py} L ${px} ${my} L ${cx} ${my} L ${cx} ${cy}`;
      edges.push({ id: `${parentBox.id}-${c.id}`, d, color });
    }
    return;
  }

  const sorted = [...childBoxes].sort((a, b) => a.x + a.w / 2 - (b.x + b.w / 2));
  const firstCx = sorted[0].x + sorted[0].w / 2;
  const lastCx = sorted[sorted.length - 1].x + sorted[sorted.length - 1].w / 2;
  const nearestY =
    dirY === 1 ? Math.min(...sorted.map((c) => c.y)) : Math.max(...sorted.map((c) => c.y + c.h));
  const spanY = Math.abs(nearestY - py);

  if (lineStyle === 'curve') {
    const anchorY = py + dirY * Math.min(16, spanY * 0.35);
    edges.push({ id: `${parentBox.id}-vstem`, d: `M ${px} ${py} L ${px} ${anchorY}`, color });
    for (const c of sorted) {
      const cx = c.x + c.w / 2;
      const cy = dirY === 1 ? c.y : c.y + c.h;
      const dy = Math.abs(cy - anchorY);
      edges.push({
        id: `${parentBox.id}-${c.id}`,
        d: `M ${px} ${anchorY} C ${px} ${anchorY + dirY * dy * 0.52}, ${cx} ${anchorY + dirY * dy * 0.42}, ${cx} ${cy}`,
        color,
      });
    }
    return;
  }

  const forkY = py + dirY * (spanY * 0.5);
  edges.push({ id: `${parentBox.id}-vstem`, d: `M ${px} ${py} L ${px} ${forkY}`, color });

  if (lineStyle === 'poly') {
    edges.push({ id: `${parentBox.id}-hspine`, d: `M ${firstCx} ${forkY} L ${lastCx} ${forkY}`, color });
    for (const c of sorted) {
      const cx = c.x + c.w / 2;
      const cy = dirY === 1 ? c.y : c.y + c.h;
      edges.push({ id: `${parentBox.id}-${c.id}`, d: `M ${cx} ${forkY} L ${cx} ${cy}`, color });
    }
    return;
  }

  const r = Math.min(10, (spanY * 0.5) * 0.55, (lastCx - firstCx) / 2);
  if (lastCx - firstCx > r * 2) {
    edges.push({
      id: `${parentBox.id}-hspine`,
      d: `M ${firstCx + r} ${forkY} L ${lastCx - r} ${forkY}`,
      color,
    });
  }
  sorted.forEach((c, idx) => {
    const cx = c.x + c.w / 2;
    const cy = dirY === 1 ? c.y : c.y + c.h;
    if (idx === 0) {
      edges.push({
        id: `${parentBox.id}-${c.id}`,
        d: `M ${cx + r} ${forkY} Q ${cx} ${forkY} ${cx} ${forkY + dirY * r} L ${cx} ${cy}`,
        color,
      });
    } else if (idx === sorted.length - 1) {
      edges.push({
        id: `${parentBox.id}-${c.id}`,
        d: `M ${cx - r} ${forkY} Q ${cx} ${forkY} ${cx} ${forkY + dirY * r} L ${cx} ${cy}`,
        color,
      });
    } else {
      edges.push({ id: `${parentBox.id}-${c.id}`, d: `M ${cx} ${forkY} L ${cx} ${cy}`, color });
    }
  });
}

/**
 * vertical indented tree connector (Org L2+, Timeline L2+, Tree Right/Left!)
 */
function emitIndentedSpine(
  parentId: string,
  trunkX: number,
  startY: number,
  childBoxes: LayoutBox[],
  branchSide: 'right' | 'left',
  dirY: 1 | -1,
  lineStyle: MindmapLineStyle,
  color: string,
  edges: EdgePath[]
) {
  if (childBoxes.length === 0) return;
  const dirX = branchSide === 'right' ? 1 : -1;
  const sorted = [...childBoxes].sort((a, b) =>
    dirY === 1
      ? a.y + a.h / 2 - (b.y + b.h / 2)
      : b.y + b.h / 2 - (a.y + a.h / 2)
  );
  const lastC = sorted[sorted.length - 1];
  const lastCy = lastC.y + lastC.h / 2;

  if (lineStyle === 'curve') {
    for (const c of sorted) {
      const cx = branchSide === 'right' ? c.x : c.x + c.w;
      const cy = c.y + c.h / 2;
      const ctrlY = cy - dirY * Math.min(20, Math.abs(cy - startY) * 0.4);
      edges.push({
        id: `${parentId}-${c.id}`,
        d: `M ${trunkX} ${startY} L ${trunkX} ${ctrlY} Q ${trunkX} ${cy} ${cx} ${cy}`,
        color,
      });
    }
    return;
  }

  const r = lineStyle === 'round' ? 8 : 0;
  const spineEndY = r > 0 ? lastCy - dirY * Math.min(r, Math.abs(lastCy - startY) * 0.5) : lastCy;
  edges.push({
    id: `${parentId}-ispine`,
    d: `M ${trunkX} ${startY} L ${trunkX} ${spineEndY}`,
    color,
  });

  sorted.forEach((c, idx) => {
    const cx = branchSide === 'right' ? c.x : c.x + c.w;
    const cy = c.y + c.h / 2;
    if (r > 0 && idx === sorted.length - 1) {
      const rr = Math.min(r, Math.abs(cx - trunkX) * 0.5, Math.abs(cy - startY) * 0.5);
      edges.push({
        id: `${parentId}-${c.id}`,
        d: `M ${trunkX} ${cy - dirY * rr} Q ${trunkX} ${cy} ${trunkX + dirX * rr} ${cy} L ${cx} ${cy}`,
        color,
      });
    } else {
      edges.push({
        id: `${parentId}-${c.id}`,
        d: `M ${trunkX} ${cy} L ${cx} ${cy}`,
        color,
      });
    }
  });
}

export function computeMindmapLayout(
  rootTitle: string,
  children: OutlineNode[],
  structure: MindmapStructureConfig,
  palette: MindmapThemePalette,
  measuredSizes: Record<string, NodeSize>
): {
  boxes: LayoutBox[];
  edges: EdgePath[];
  bounds: RectBounds;
  subtreeBounds: Map<string, RectBounds>;
} {
  const boxes: LayoutBox[] = [];
  const edges: EdgePath[] = [];
  const { family, lineStyle } = structure;
  const lineColor = palette.line;

  const getRootSize = (): NodeSize =>
    measuredSizes['ROOT'] || fallbackEstimateSize(rootTitle, true, 0);

  const getNodeSize = (n: OutlineNode, depth: number): NodeSize => {
    const measured = measuredSizes[n.id];
    if (measured && measured.w > 12 && measured.h > 12) return measured;
    const hasPre = Boolean(n.icon) || (n.checked !== null && n.checked !== undefined);
    return fallbackEstimateSize(
      stripHtml(n.html),
      false,
      depth,
      n.note,
      n.images?.length || 0,
      hasPre,
      n.table?.rows.length || 0
    );
  };

  const rootSize = getRootSize();

  if (family === 'org_down' || family === 'org_up') {
    // ORG CHART:
    // Level 0 -> Level 1: horizontal row
    // Level 1 -> Level 2+: compact indented vertical tree list under each L1 node!
    const isUp = family === 'org_up';
    const dirY: 1 | -1 = isUp ? -1 : 1;
    const INDENT = 24;
    const V_ITEM_GAP = 14;
    const COL_GAP = 36;

    // Measure indented subtree width & height for each L1 node
    const measureIndented = (list: OutlineNode[], depth: number): { w: number; h: number } => {
      let maxW = 0;
      let totalH = 0;
      for (let i = 0; i < list.length; i++) {
        const n = list[i];
        const sz = getNodeSize(n, depth);
        if (i > 0) totalH += V_ITEM_GAP;
        totalH += sz.h;
        maxW = Math.max(maxW, sz.w);
        if (!n.collapsed && n.children.length) {
          const sub = measureIndented(n.children, depth + 1);
          totalH += V_ITEM_GAP + sub.h;
          maxW = Math.max(maxW, INDENT + sub.w);
        }
      }
      return { w: maxW, h: totalH };
    };

    const colDims = children.map((c) => {
      const sz = getNodeSize(c, 1);
      if (c.collapsed || !c.children.length) return { sz, colW: sz.w, subH: 0 };
      const sub = measureIndented(c.children, 2);
      return { sz, colW: Math.max(sz.w, sz.w / 2 + 20 + sub.w), subH: sub.h };
    });

    const totalRowW = colDims.reduce((acc, d, i) => acc + d.colW + (i > 0 ? COL_GAP : 0), 0);

    const rootBox: LayoutBox = {
      id: 'ROOT',
      isRoot: true,
      depth: 0,
      side: isUp ? 'up' : 'down',
      childDir: isUp ? 'up' : 'down',
      x: -rootSize.w / 2,
      y: 0,
      w: rootSize.w,
      h: rootSize.h,
      parentId: null,
      hiddenChildrenCount: 0,
    };
    boxes.push(rootBox);

    const placeIndented = (
      list: OutlineNode[],
      parentBox: LayoutBox,
      trunkX: number,
      startY: number,
      depth: number
    ): number => {
      let cursorY = startY;
      const directChildBoxes: LayoutBox[] = [];
      for (const n of list) {
        const sz = getNodeSize(n, depth);
        const y = isUp ? cursorY - sz.h : cursorY;
        const box: LayoutBox = {
          id: n.id,
          isRoot: false,
          node: n,
          depth,
          side: 'right',
          childDir: isUp ? 'up' : 'down',
          x: trunkX + 18,
          y,
          w: sz.w,
          h: sz.h,
          parentId: parentBox.id,
          hiddenChildrenCount: n.collapsed ? countSubtreeNodes(n) - 1 : 0,
        };
        boxes.push(box);
        directChildBoxes.push(box);
        cursorY = isUp ? y - V_ITEM_GAP : y + sz.h + V_ITEM_GAP;
        if (!n.collapsed && n.children.length) {
          const nextTrunkX = box.x + 18;
          cursorY = placeIndented(
            n.children,
            box,
            nextTrunkX,
            isUp ? box.y - V_ITEM_GAP : box.y + box.h + V_ITEM_GAP,
            depth + 1
          );
        }
      }
      const parentEdgeY = isUp ? parentBox.y : parentBox.y + parentBox.h;
      emitIndentedSpine(parentBox.id, trunkX, parentEdgeY, directChildBoxes, 'right', dirY, lineStyle, lineColor, edges);
      return cursorY;
    };

    const l1Boxes: LayoutBox[] = [];
    let curX = -totalRowW / 2;
    children.forEach((n, i) => {
      const { sz, colW } = colDims[i];
      const l1X = curX;
      const l1Y = isUp ? rootBox.y - 60 - sz.h : rootBox.y + rootBox.h + 60;
      const box: LayoutBox = {
        id: n.id,
        isRoot: false,
        node: n,
        depth: 1,
        side: isUp ? 'up' : 'down',
        childDir: isUp ? 'up' : 'down',
        x: l1X,
        y: l1Y,
        w: sz.w,
        h: sz.h,
        parentId: 'ROOT',
        hiddenChildrenCount: n.collapsed ? countSubtreeNodes(n) - 1 : 0,
      };
      boxes.push(box);
      l1Boxes.push(box);

      if (!n.collapsed && n.children.length) {
        const trunkX = box.x + Math.min(26, box.w / 2);
        placeIndented(
          n.children,
          box,
          trunkX,
          isUp ? box.y - 26 : box.y + box.h + 26,
          2
        );
      }
      curX += colW + COL_GAP;
    });

    emitVerticalFork(rootBox, l1Boxes, dirY, lineStyle, lineColor, edges);
  } else if (family === 'tree_right' || family === 'tree_left') {
    // TREE:
    // Clean vertical trunk descending from ROOT bottom-center, indented nested trunks!
    const isLeft = family === 'tree_left';
    const dirX = isLeft ? -1 : 1;
    const rootBox: LayoutBox = {
      id: 'ROOT',
      isRoot: true,
      depth: 0,
      side: isLeft ? 'left' : 'right',
      childDir: 'down',
      x: -rootSize.w / 2,
      y: 0,
      w: rootSize.w,
      h: rootSize.h,
      parentId: null,
      hiddenChildrenCount: 0,
    };
    boxes.push(rootBox);

    const walkTree = (
      list: OutlineNode[],
      parentBox: LayoutBox,
      trunkX: number,
      startY: number,
      depth: number
    ): number => {
      let curY = startY;
      const directBoxes: LayoutBox[] = [];
      for (const n of list) {
        const sz = getNodeSize(n, depth);
        const x = isLeft ? trunkX - 20 - sz.w : trunkX + 20;
        const box: LayoutBox = {
          id: n.id,
          isRoot: false,
          node: n,
          depth,
          side: isLeft ? 'left' : 'right',
          childDir: 'down',
          x,
          y: curY,
          w: sz.w,
          h: sz.h,
          parentId: parentBox.id,
          hiddenChildrenCount: n.collapsed ? countSubtreeNodes(n) - 1 : 0,
        };
        boxes.push(box);
        directBoxes.push(box);
        const collapsedExtra = n.collapsed && n.children.length > 0 ? 12 : 0;
        curY += sz.h + 18 + collapsedExtra;
        if (!n.collapsed && n.children.length) {
          const childTrunkX = isLeft ? box.x + box.w - Math.min(26, box.w / 2) : box.x + Math.min(26, box.w / 2);
          curY = walkTree(n.children, box, childTrunkX, box.y + box.h + 24, depth + 1);
        }
      }
      emitIndentedSpine(
        parentBox.id,
        trunkX,
        parentBox.y + parentBox.h,
        directBoxes,
        isLeft ? 'left' : 'right',
        1,
        lineStyle,
        lineColor,
        edges
      );
      return curY + 6;
    };

    const rootTrunkX = rootBox.x + rootBox.w / 2 + dirX * -Math.min(18, rootBox.w * 0.12);
    walkTree(children, rootBox, rootTrunkX, rootBox.y + rootBox.h + 24, 1);
  } else if (family === 'timeline') {
    // TIMELINE:
    // ROOT + ALL Level-1 nodes sit directly along the horizontal main spine!
    // Even L1 branches expand UPWARD (L2 stacked up, L3+ expanding cleanly rightward).
    // Odd L1 branches expand DOWNWARD (L2 stacked down, L3+ expanding cleanly rightward).
    const H_SUB_GAP = 42;
    const V_SUB_GAP = 14;
    const SPINE_GAP = 56;
    const subHMap = new Map<string, number>();
    const subWMap = new Map<string, number>();

    const measureHSub = (n: OutlineNode, depth: number): { w: number; h: number } => {
      const sz = getNodeSize(n, depth);
      if (n.collapsed || !n.children.length) {
        subWMap.set(n.id, sz.w);
        subHMap.set(n.id, sz.h);
        return sz;
      }
      let maxCW = 0;
      let totalCH = 0;
      n.children.forEach((c, idx) => {
        const d = measureHSub(c, depth + 1);
        maxCW = Math.max(maxCW, d.w);
        totalCH += d.h + (idx > 0 ? V_SUB_GAP : 0);
      });
      const w = sz.w + H_SUB_GAP + maxCW;
      const h = Math.max(sz.h, totalCH);
      subWMap.set(n.id, w);
      subHMap.set(n.id, h);
      return { w, h };
    };

    const placeRightSubtree = (list: OutlineNode[], parentBox: LayoutBox, depth: number) => {
      const totalH = list.reduce((acc, c, i) => acc + (subHMap.get(c.id) || 0) + (i > 0 ? V_SUB_GAP : 0), 0);
      let curY = parentBox.y + parentBox.h / 2 - totalH / 2;
      const cBoxes: LayoutBox[] = [];
      for (const n of list) {
        const sz = getNodeSize(n, depth);
        const sh = subHMap.get(n.id) || sz.h;
        const box: LayoutBox = {
          id: n.id,
          isRoot: false,
          node: n,
          depth,
          side: 'right',
          childDir: 'right',
          x: parentBox.x + parentBox.w + H_SUB_GAP,
          y: curY + (sh - sz.h) / 2,
          w: sz.w,
          h: sz.h,
          parentId: parentBox.id,
          hiddenChildrenCount: n.collapsed ? countSubtreeNodes(n) - 1 : 0,
        };
        boxes.push(box);
        cBoxes.push(box);
        if (!n.collapsed && n.children.length) {
          placeRightSubtree(n.children, box, depth + 1);
        }
        curY += sh + V_SUB_GAP;
      }
      emitHorizontalFork(parentBox, cBoxes, 'right', lineStyle, lineColor, edges);
    };

    const rootBox: LayoutBox = {
      id: 'ROOT',
      isRoot: true,
      depth: 0,
      side: 'right',
      childDir: 'right',
      x: 0,
      y: -rootSize.h / 2,
      w: rootSize.w,
      h: rootSize.h,
      parentId: null,
      hiddenChildrenCount: 0,
    };
    boxes.push(rootBox);

    let prevRightX = rootBox.x + rootBox.w;
    let curX = prevRightX + SPINE_GAP;

    children.forEach((l1, idx) => {
      const l1Sz = getNodeSize(l1, 1);
      const isUp = idx % 2 === 0;
      const dirY: 1 | -1 = isUp ? -1 : 1;

      const l1Box: LayoutBox = {
        id: l1.id,
        isRoot: false,
        node: l1,
        depth: 1,
        side: isUp ? 'up' : 'down',
        childDir: isUp ? 'up' : 'down',
        x: curX,
        y: -l1Sz.h / 2,
        w: l1Sz.w,
        h: l1Sz.h,
        parentId: 'ROOT',
        hiddenChildrenCount: l1.collapsed ? countSubtreeNodes(l1) - 1 : 0,
      };
      boxes.push(l1Box);

      // Horizontal spine link from previous spine node right edge to this L1 left edge!
      edges.push({
        id: `tl-spine-${idx}`,
        d: `M ${prevRightX} 0 L ${l1Box.x} 0`,
        color: lineColor,
      });

      let branchMaxRight = l1Box.x + l1Box.w;
      if (!l1.collapsed && l1.children.length) {
        const trunkX = l1Box.x + l1Box.w / 2;
        let curY = isUp ? l1Box.y - 28 : l1Box.y + l1Box.h + 28;
        const l2Boxes: LayoutBox[] = [];

        for (const l2 of l1.children) {
          const dim = measureHSub(l2, 2);
          const sz = getNodeSize(l2, 2);
          const l2X = trunkX + 18;
          const l2Y = isUp ? curY - dim.h / 2 - sz.h / 2 : curY + dim.h / 2 - sz.h / 2;
          const l2Box: LayoutBox = {
            id: l2.id,
            isRoot: false,
            node: l2,
            depth: 2,
            side: 'right',
            childDir: 'right',
            x: l2X,
            y: l2Y,
            w: sz.w,
            h: sz.h,
            parentId: l1Box.id,
            hiddenChildrenCount: l2.collapsed ? countSubtreeNodes(l2) - 1 : 0,
          };
          boxes.push(l2Box);
          l2Boxes.push(l2Box);
          branchMaxRight = Math.max(branchMaxRight, l2X + dim.w);

          if (!l2.collapsed && l2.children.length) {
            placeRightSubtree(l2.children, l2Box, 3);
          }
          curY = isUp ? curY - dim.h - V_SUB_GAP : curY + dim.h + V_SUB_GAP;
        }

        emitIndentedSpine(
          l1Box.id,
          trunkX,
          isUp ? l1Box.y : l1Box.y + l1Box.h,
          l2Boxes,
          'right',
          dirY,
          lineStyle,
          lineColor,
          edges
        );
      }

      prevRightX = l1Box.x + l1Box.w;
      curX = Math.max(prevRightX + SPINE_GAP, branchMaxRight + 38);
    });
  } else {
    // MINDMAP (balanced) / LOGIC RIGHT / LOGIC LEFT
    const H_GAP = 54;
    const L1_V_GAP = 22;
    const LEAF_V_GAP = 14;
    const subtreeH = new Map<string, number>();

    const measure = (n: OutlineNode, depth: number): number => {
      const sz = getNodeSize(n, depth);
      if (n.collapsed || !n.children.length) {
        subtreeH.set(n.id, sz.h);
        return sz.h;
      }
      const gap = depth === 0 ? L1_V_GAP : LEAF_V_GAP;
      const total = n.children.reduce((acc, c, i) => acc + measure(c, depth + 1) + (i > 0 ? gap : 0), 0);
      const finalH = Math.max(sz.h, total);
      subtreeH.set(n.id, finalH);
      return finalH;
    };

    const rightChildren: OutlineNode[] = [];
    const leftChildren: OutlineNode[] = [];
    children.forEach((c, idx) => {
      measure(c, 1);
      if (family === 'logic_left') {
        leftChildren.push(c);
      } else if (family === 'logic_right') {
        rightChildren.push(c);
      } else if (children.length >= 2 && idx >= Math.ceil(children.length / 2)) {
        leftChildren.push(c);
      } else {
        rightChildren.push(c);
      }
    });

    const rootBox: LayoutBox = {
      id: 'ROOT',
      isRoot: true,
      depth: 0,
      side: 'center',
      childDir: family === 'logic_left' ? 'left' : 'right',
      x: -rootSize.w / 2,
      y: -rootSize.h / 2,
      w: rootSize.w,
      h: rootSize.h,
      parentId: null,
      hiddenChildrenCount: 0,
    };
    boxes.push(rootBox);

    const placeSide = (
      items: OutlineNode[],
      parentBox: LayoutBox,
      side: 'left' | 'right',
      depth: number
    ) => {
      const gap = depth === 1 ? L1_V_GAP : LEAF_V_GAP;
      const totalH = items.reduce((acc, n, i) => acc + (subtreeH.get(n.id) || 0) + (i > 0 ? gap : 0), 0);
      let curY = parentBox.y + parentBox.h / 2 - totalH / 2;
      const directBoxes: LayoutBox[] = [];

      for (const n of items) {
        const sz = getNodeSize(n, depth);
        const sh = subtreeH.get(n.id) || sz.h;
        const y = curY + (sh - sz.h) / 2;
        const x =
          side === 'right'
            ? parentBox.x + parentBox.w + H_GAP
            : parentBox.x - H_GAP - sz.w;

        const box: LayoutBox = {
          id: n.id,
          isRoot: false,
          node: n,
          depth,
          side,
          childDir: side,
          x,
          y,
          w: sz.w,
          h: sz.h,
          parentId: parentBox.id,
          hiddenChildrenCount: n.collapsed ? countSubtreeNodes(n) - 1 : 0,
        };
        boxes.push(box);
        directBoxes.push(box);

        if (!n.collapsed && n.children.length) {
          placeSide(n.children, box, side, depth + 1);
        }
        curY += sh + gap;
      }

      emitHorizontalFork(parentBox, directBoxes, side, lineStyle, lineColor, edges);
    };

    if (rightChildren.length) placeSide(rightChildren, rootBox, 'right', 1);
    if (leftChildren.length) placeSide(leftChildren, rootBox, 'left', 1);
  }

  // Compute bounding box of every visible subtree (used by Summary Brackets)
  const boxMap = new Map<string, LayoutBox>();
  const childrenMap = new Map<string, string[]>();
  for (const b of boxes) {
    boxMap.set(b.id, b);
    if (b.parentId) {
      const arr = childrenMap.get(b.parentId) || [];
      arr.push(b.id);
      childrenMap.set(b.parentId, arr);
    }
  }

  const subtreeBounds = new Map<string, RectBounds>();
  const calcSubBounds = (id: string): RectBounds => {
    const cached = subtreeBounds.get(id);
    if (cached) return cached;
    const b = boxMap.get(id)!;
    const rect: RectBounds = {
      minX: b.x,
      minY: b.y,
      maxX: b.x + b.w,
      maxY: b.y + b.h,
    };
    const kids = childrenMap.get(id) || [];
    for (const cid of kids) {
      const cb = calcSubBounds(cid);
      rect.minX = Math.min(rect.minX, cb.minX);
      rect.minY = Math.min(rect.minY, cb.minY);
      rect.maxX = Math.max(rect.maxX, cb.maxX);
      rect.maxY = Math.max(rect.maxY, cb.maxY);
    }
    subtreeBounds.set(id, rect);
    return rect;
  };
  for (const b of boxes) calcSubBounds(b.id);

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const b of boxes) {
    minX = Math.min(minX, b.x - 80);
    minY = Math.min(minY, b.y - 80);
    maxX = Math.max(maxX, b.x + b.w + 80);
    maxY = Math.max(maxY, b.y + b.h + 80);
  }
  if (!Number.isFinite(minX)) {
    minX = -200;
    minY = -100;
    maxX = 200;
    maxY = 100;
  }

  return { boxes, edges, bounds: { minX, minY, maxX, maxY }, subtreeBounds };
}

export function curlyBracePath(
  side: 'left' | 'right' | 'up' | 'down',
  rect: RectBounds
): { d: string; labelX: number; labelY: number } {
  const pad = 34;
  if (side === 'left') {
    const x = rect.minX - pad;
    const y1 = rect.minY + 4;
    const y2 = rect.maxY - 4;
    const my = (y1 + y2) / 2;
    const tipX = x - 14;
    return {
      d: `M ${x} ${y1} Q ${x - 8} ${y1} ${x - 8} ${Math.min(my - 4, y1 + 12)} L ${x - 8} ${my - 8} Q ${x - 8} ${my} ${tipX} ${my} Q ${x - 8} ${my} ${x - 8} ${my + 8} L ${x - 8} ${Math.max(my + 4, y2 - 12)} Q ${x - 8} ${y2} ${x} ${y2}`,
      labelX: tipX - 10,
      labelY: my,
    };
  }
  if (side === 'down') {
    const y = rect.maxY + pad;
    const x1 = rect.minX + 4;
    const x2 = rect.maxX - 4;
    const mx = (x1 + x2) / 2;
    const tipY = y + 14;
    return {
      d: `M ${x1} ${y} Q ${x1} ${y + 8} ${Math.min(mx - 4, x1 + 12)} ${y + 8} L ${mx - 8} ${y + 8} Q ${mx} ${y + 8} ${mx} ${tipY} Q ${mx} ${y + 8} ${mx + 8} ${y + 8} L ${Math.max(mx + 4, x2 - 12)} ${y + 8} Q ${x2} ${y + 8} ${x2} ${y}`,
      labelX: mx,
      labelY: tipY + 18,
    };
  }
  if (side === 'up') {
    const y = rect.minY - pad;
    const x1 = rect.minX + 4;
    const x2 = rect.maxX - 4;
    const mx = (x1 + x2) / 2;
    const tipY = y - 14;
    return {
      d: `M ${x1} ${y} Q ${x1} ${y - 8} ${Math.min(mx - 4, x1 + 12)} ${y - 8} L ${mx - 8} ${y - 8} Q ${mx} ${y - 8} ${mx} ${tipY} Q ${mx} ${y - 8} ${mx + 8} ${y - 8} L ${Math.max(mx + 4, x2 - 12)} ${y - 8} Q ${x2} ${y - 8} ${x2} ${y}`,
      labelX: mx,
      labelY: tipY - 18,
    };
  }
  const x = rect.maxX + pad;
  const y1 = rect.minY + 4;
  const y2 = rect.maxY - 4;
  const my = (y1 + y2) / 2;
  const tipX = x + 14;
  return {
    d: `M ${x} ${y1} Q ${x + 8} ${y1} ${x + 8} ${Math.min(my - 4, y1 + 12)} L ${x + 8} ${my - 8} Q ${x + 8} ${my} ${tipX} ${my} Q ${x + 8} ${my} ${x + 8} ${my + 8} L ${x + 8} ${Math.max(my + 4, y2 - 12)} Q ${x + 8} ${y2} ${x} ${y2}`,
    labelX: tipX + 10,
    labelY: my,
  };
}
