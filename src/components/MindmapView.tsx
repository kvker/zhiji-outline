import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, Minus, Plus, Table2, X } from 'lucide-react';
import type {
  DocItem,
  FormatBrush,
  MindmapConnection,
  MindmapStructureConfig,
  MindmapSummary,
  MindmapThemeId,
  OutlineNode,
} from '../types';
import {
  cloneSubtree,
  createNode,
  findNode,
  stripHtml,
  uid,
} from '../utils/tree';
import {
  parseClipboardToOutline,
  serializeNodesToClipboard,
} from '../utils/clipboardPaste';
import {
  applyFormatBrushToNode,
  applyWholeNodeFormat,
  extractNodeFormatBrush,
  highlightSearchInHtml,
  sanitizeInlineHtml,
  type InlineFormatAction,
} from '../utils/richText';
import { resolveMindmapTheme } from '../data/mindmapPresets';
import { MindmapRightToolbar } from './MindmapRightToolbar';
import { MindmapBottomDock } from './MindmapBottomDock';
import { MindmapContextMenu } from './MindmapContextMenu';
import { createDefaultTable, InlineTableEditor } from './InlineTableEditor';
import {
  computeMindmapLayout,
  curlyBracePath,
  type LayoutBox,
  type NodeSize,
} from './mindmap/layout';

interface MindmapViewProps {
  doc: DocItem;
  drilledId: string | null;
  findQuery: string;
  structure: MindmapStructureConfig;
  themeId: MindmapThemeId;
  customBg: string;
  historyStructures: MindmapStructureConfig[];
  historyThemes: MindmapThemeId[];
  formatBrush: FormatBrush | null;
  onChangeStructure: (s: MindmapStructureConfig) => void;
  onChangeTheme: (id: MindmapThemeId) => void;
  onChangeCustomBg: (bg: string) => void;
  onSaveDefaultStructure: () => void;
  onSaveDefaultTheme: () => void;
  onSetFormatBrush: (brush: FormatBrush | null) => void;
  onUpdateTitle: (title: string) => void;
  onUpdateNodeHtml: (nodeId: string, html: string, recordUndo?: boolean) => void;
  onPatchNode: (nodeId: string, patch: Partial<OutlineNode>, recordUndo?: boolean) => void;
  onAddChild: (parentId: string | null) => string;
  onAddSibling: (nodeId: string) => string;
  onInsertParent: (nodeId: string) => string | null;
  onDuplicateNode: (nodeId: string) => string | null;
  onPasteSubtree: (targetParentId: string | null, subtree: OutlineNode) => string;
  onPasteNodes: (targetParentId: string | null, nodes: OutlineNode[]) => string | null;
  onDeleteOnlyCurrent: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onToggleSiblingsCollapsed: (nodeId: string) => void;
  onDrillInto: (nodeId: string | null) => void;
  onReparentNode: (dragId: string, targetParentId: string) => void;
  onUpdateConnections: (next: MindmapConnection[]) => void;
  onUpdateSummaries: (next: MindmapSummary[]) => void;
  onTriggerImagePicker: (nodeId: string) => void;
  onOpenLightbox: (imageId: string) => void;
  onToast: (msg: string) => void;
}


export const MindmapView: React.FC<MindmapViewProps> = ({
  doc,
  drilledId,
  findQuery,
  structure,
  themeId,
  customBg,
  historyStructures,
  historyThemes,
  formatBrush,
  onChangeStructure,
  onChangeTheme,
  onChangeCustomBg,
  onSaveDefaultStructure,
  onSaveDefaultTheme,
  onSetFormatBrush,
  onUpdateTitle,
  onUpdateNodeHtml,
  onPatchNode,
  onAddChild,
  onAddSibling,
  onInsertParent,
  onDuplicateNode,
  onPasteSubtree,
  onPasteNodes,
  onDeleteOnlyCurrent,
  onDeleteNode,
  onToggleSiblingsCollapsed,
  onDrillInto,
  onReparentNode,
  onUpdateConnections,
  onUpdateSummaries,
  onTriggerImagePicker,
  onOpenLightbox,
  onToast,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const nodeElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const [measuredSizes, setMeasuredSizes] = useState<Record<string, NodeSize>>({});
  const lastCenteredKeyRef = useRef<string>('');

  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [scale, setScale] = useState(1);
  const [panning, setPanning] = useState(false);
  const panOrigin = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const [selectedId, setSelectedId] = useState<string>(() => doc.nodes[0]?.id || 'ROOT');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [noteModalNodeId, setNoteModalNodeId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [tableModalNodeId, setTableModalNodeId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; nodeId: string } | null>(null);
  const [clipboardNode, setClipboardNode] = useState<OutlineNode | null>(null);

  // Cross-node connection mode
  const [connectingFromId, setConnectingFromId] = useState<string | null>(null);
  const [editingConnId, setEditingConnId] = useState<string | null>(null);
  const [connDraft, setConnDraft] = useState('');

  // Summary inline editing
  const [editingSummaryId, setEditingSummaryId] = useState<string | null>(null);
  const [summaryDraft, setSummaryDraft] = useState('');

  // Drag-to-reparent state
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  const palette = useMemo(() => resolveMindmapTheme(themeId), [themeId]);
  const effectiveBg = customBg || palette.bg;
  const drilledNode = drilledId ? findNode(doc.nodes, drilledId) : null;
  const rootTitle = drilledNode ? stripHtml(drilledNode.html) || '未命名主题' : doc.title || '无标题文档';
  const rootChildren = drilledNode ? drilledNode.children : doc.nodes;

  const { boxes, edges, bounds, subtreeBounds } = useMemo(
    () => computeMindmapLayout(rootTitle, rootChildren, structure, palette, measuredSizes),
    [rootTitle, rootChildren, structure, palette, measuredSizes]
  );

  // Real DOM measurement pass: measures EVERY node's true rendered offsetWidth & offsetHeight synchronously!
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

  // ResizeObserver keeps measurements rock-solid when images load or fonts finish rendering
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

  const connections = doc.connections || [];
  const summaries = doc.summaries || [];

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

  // Auto-fit & center synchronously right after real DOM measurements settle whenever structure/doc/drill changes!
  const centerKey = `${doc.id}|${drilledId || ''}|${structure.family}`;
  useLayoutEffect(() => {
    if (lastCenteredKeyRef.current === centerKey) return;
    if (boxes.length > 0 && !measuredSizes['ROOT']) return;
    lastCenteredKeyRef.current = centerKey;
    centerView(true);
  }, [centerKey, measuredSizes, boxes.length, centerView]);

  const selectedNode = selectedId !== 'ROOT' ? findNode(doc.nodes, selectedId) : null;
  const selectedSummary = selectedId !== 'ROOT' ? summaries.find((s) => s.targetNodeId === selectedId) : null;

  const startEditing = (id: string) => {
    setSelectedId(id);
    setEditingId(id);
    if (id === 'ROOT') {
      setEditDraft(rootTitle);
    } else {
      const node = findNode(doc.nodes, id);
      setEditDraft(node ? stripHtml(node.html) : '');
    }
  };

  const commitEdit = () => {
    if (!editingId) return;
    if (editingId === 'ROOT') {
      if (drilledNode) onUpdateNodeHtml(drilledNode.id, editDraft.trim() || '未命名主题', true);
      else onUpdateTitle(editDraft.trim() || '无标题文档');
    } else {
      onUpdateNodeHtml(editingId, editDraft.trim(), true);
    }
    setEditingId(null);
  };

  const applyFormatToSelected = (action: InlineFormatAction) => {
    if (!selectedNode) return;
    onUpdateNodeHtml(selectedNode.id, applyWholeNodeFormat(selectedNode.html, action), true);
  };

  const handleToggleFormatBrush = (continuous: boolean) => {
    if (formatBrush && formatBrush.continuous === continuous) {
      onSetFormatBrush(null);
      return;
    }
    if (!selectedNode) return;
    const brush = extractNodeFormatBrush(selectedNode, continuous);
    onSetFormatBrush(brush);
    onToast(continuous ? '已开启连续格式刷，点击任意节点应用（Esc 退出）' : '已复制节点样式，点击目标节点应用');
  };

  const handleToggleTable = () => {
    if (!selectedNode) return;
    if (selectedNode.table) {
      setTableModalNodeId(selectedNode.id);
    } else {
      onPatchNode(selectedNode.id, { table: createDefaultTable() }, true);
      setTableModalNodeId(selectedNode.id);
      onToast('已添加表格');
    }
  };

  const handleToggleSummary = () => {
    if (!selectedNode) return;
    const existing = summaries.find((s) => s.targetNodeId === selectedNode.id);
    if (existing) {
      onUpdateSummaries(summaries.filter((s) => s.id !== existing.id));
      onToast('已移除概要');
    } else {
      const created: MindmapSummary = {
        id: uid('sum'),
        targetNodeId: selectedNode.id,
        text: '概要总结',
      };
      onUpdateSummaries([...summaries, created]);
      setEditingSummaryId(created.id);
      setSummaryDraft(created.text);
      onToast('已添加概要括号');
    }
  };

  const writeNodeToSystemClipboard = (node: OutlineNode) => {
    const { html, plain } = serializeNodesToClipboard([node]);
    try {
      if (navigator.clipboard && typeof ClipboardItem !== 'undefined' && navigator.clipboard.write) {
        const item = new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([plain], { type: 'text/plain' }),
        });
        navigator.clipboard.write([item]).catch(() => {
          navigator.clipboard.writeText?.(plain).catch(() => {});
        });
      } else {
        navigator.clipboard?.writeText?.(plain).catch(() => {});
      }
    } catch {
      // Fallback to in-app clipboardNode state
    }
  };

  const handleCopySelected = (targetId = selectedId) => {
    if (targetId === 'ROOT') return;
    const n = findNode(doc.nodes, targetId);
    if (!n) return;
    setClipboardNode(cloneSubtree(n, true));
    writeNodeToSystemClipboard(n);
    onToast('已复制主题');
  };

  const handleCutSelected = (targetId = selectedId) => {
    if (targetId === 'ROOT') return;
    const n = findNode(doc.nodes, targetId);
    if (!n) return;
    setClipboardNode(cloneSubtree(n, true));
    writeNodeToSystemClipboard(n);
    onDeleteNode(targetId);
    setSelectedId('ROOT');
    onToast('已剪切主题');
  };

  const handlePasteToSelected = (targetId = selectedId) => {
    if (!clipboardNode) return;
    const newId = onPasteSubtree(targetId === 'ROOT' ? drilledId : targetId, clipboardNode);
    setSelectedId(newId);
    onToast('已粘贴主题');
  };

  // Native clipboard paste listener so ⌘+V from Mubu / Outliner / text directly pastes trees onto the selected Mindmap node!
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (editingId || noteModalNodeId || tableModalNodeId || editingConnId || editingSummaryId) return;
      const targetEl = e.target as HTMLElement | null;
      const tag = targetEl?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || targetEl?.isContentEditable) return;

      const parsed = parseClipboardToOutline(e.clipboardData);
      const targetParentId = selectedId === 'ROOT' ? drilledId : selectedId;

      if (parsed?.kind === 'nodes' && parsed.nodes.length > 0) {
        e.preventDefault();
        const lastId = onPasteNodes(targetParentId, parsed.nodes);
        if (lastId) setSelectedId(lastId);
        return;
      }
      if (parsed?.kind === 'inline' && parsed.html) {
        e.preventDefault();
        const single = createNode({ html: parsed.html });
        const lastId = onPasteNodes(targetParentId, [single]);
        if (lastId) setSelectedId(lastId);
        return;
      }
      if (clipboardNode) {
        e.preventDefault();
        const newId = onPasteSubtree(targetParentId, clipboardNode);
        setSelectedId(newId);
        onToast('已粘贴主题');
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [
    editingId,
    noteModalNodeId,
    tableModalNodeId,
    editingConnId,
    editingSummaryId,
    selectedId,
    drilledId,
    clipboardNode,
    onPasteNodes,
    onPasteSubtree,
    onToast,
  ]);

  // Full Mubu Mindmap keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (editingId || noteModalNodeId || tableModalNodeId || editingConnId || editingSummaryId) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const meta = e.metaKey || e.ctrlKey;

      if (e.key === 'Escape') {
        if (connectingFromId) setConnectingFromId(null);
        if (formatBrush) onSetFormatBrush(null);
        if (contextMenu) setContextMenu(null);
        return;
      }

      if (meta && !e.altKey && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        setScale((s) => Math.min(2.5, +(s + 0.1).toFixed(2)));
        return;
      }
      if (meta && !e.altKey && e.key === '-') {
        e.preventDefault();
        setScale((s) => Math.max(0.3, +(s - 0.1).toFixed(2)));
        return;
      }
      if (meta && !e.altKey && e.key === '0') {
        e.preventDefault();
        centerView(false);
        return;
      }

      if (e.key === 'Tab' && e.shiftKey && selectedId !== 'ROOT') {
        e.preventDefault();
        const newParentId = onInsertParent(selectedId);
        if (newParentId) {
          setSelectedId(newParentId);
          setEditingId(newParentId);
          setEditDraft('');
        }
        return;
      }
      if (e.key === 'Tab' && !e.shiftKey) {
        e.preventDefault();
        const newId = onAddChild(selectedId === 'ROOT' ? drilledId : selectedId);
        setSelectedId(newId);
        setEditingId(newId);
        setEditDraft('');
        return;
      }
      if (e.key === 'Enter' && e.shiftKey && selectedNode) {
        e.preventDefault();
        setNoteModalNodeId(selectedNode.id);
        setNoteDraft(selectedNode.note || '');
        return;
      }
      if (e.key === 'Enter' && e.altKey && selectedNode) {
        e.preventDefault();
        onTriggerImagePicker(selectedNode.id);
        return;
      }
      if (e.key === 'Enter' && !meta && selectedId !== 'ROOT') {
        e.preventDefault();
        const newId = onAddSibling(selectedId);
        setSelectedId(newId);
        setEditingId(newId);
        setEditDraft('');
        return;
      }
      if ((e.key === 'Backspace' || e.key === 'Delete') && selectedId !== 'ROOT') {
        e.preventDefault();
        onDeleteNode(selectedId);
        setSelectedId('ROOT');
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        startEditing(selectedId);
        return;
      }

      if (meta && !e.shiftKey && e.key.toLowerCase() === 'c' && selectedId !== 'ROOT') {
        e.preventDefault();
        handleCopySelected();
        return;
      }
      if (meta && !e.shiftKey && e.key.toLowerCase() === 'x' && selectedId !== 'ROOT') {
        e.preventDefault();
        handleCutSelected();
        return;
      }
      if (meta && !e.shiftKey && e.key.toLowerCase() === 'd' && selectedId !== 'ROOT') {
        e.preventDefault();
        const dupId = onDuplicateNode(selectedId);
        if (dupId) setSelectedId(dupId);
        return;
      }

      if (meta && e.key === '.' && selectedNode) {
        e.preventDefault();
        if (e.shiftKey) {
          onToggleSiblingsCollapsed(selectedNode.id);
        } else if (selectedNode.children.length > 0) {
          onPatchNode(selectedNode.id, { collapsed: !selectedNode.collapsed }, false);
        }
        return;
      }

      if (meta && e.key === ']' && selectedId !== 'ROOT') {
        e.preventDefault();
        onDrillInto(selectedId);
        return;
      }
      if (meta && e.key === '[' && drilledId) {
        e.preventDefault();
        onDrillInto(null);
        return;
      }

      if (selectedNode) {
        const low = e.key.toLowerCase();
        if (meta && !e.shiftKey && !e.altKey && ['b', 'i', 'u'].includes(low)) {
          e.preventDefault();
          const map = { b: 'bold', i: 'italic', u: 'underline' } as const;
          applyFormatToSelected({ type: map[low as 'b' | 'i' | 'u'] });
          return;
        }
        if (meta && e.shiftKey && low === 'l') {
          e.preventDefault();
          onPatchNode(selectedNode.id, { checked: selectedNode.checked === null || selectedNode.checked === undefined ? false : null }, true);
          return;
        }
        if (meta && e.shiftKey && low === 'k') {
          e.preventDefault();
          onPatchNode(selectedNode.id, { checked: !selectedNode.checked }, true);
          return;
        }
        if (meta && e.shiftKey && low === 'x') {
          e.preventDefault();
          applyFormatToSelected({ type: 'cloze' });
          return;
        }
        if (meta && e.shiftKey && low === 'c') {
          e.preventDefault();
          handleToggleFormatBrush(false);
          return;
        }
        if (meta && e.shiftKey && low === 'v' && formatBrush) {
          e.preventDefault();
          onPatchNode(selectedNode.id, applyFormatBrushToNode(selectedNode, formatBrush), true);
          if (!formatBrush.continuous) onSetFormatBrush(null);
          return;
        }
        if (meta && e.altKey && low === 't') {
          e.preventDefault();
          handleToggleTable();
          return;
        }
        if (e.altKey && !meta && low === 'l') {
          e.preventDefault();
          applyFormatToSelected({ type: 'code' });
          return;
        }
        if (meta && e.altKey) {
          const hlMap: Record<string, string> = { y: 'yellow', r: 'red', h: 'gray', g: 'green', b: 'blue', p: 'pink', c: 'cyan' };
          if (hlMap[low]) {
            e.preventDefault();
            applyFormatToSelected({ type: 'highlight', key: hlMap[low] });
            return;
          }
        }
        if (e.altKey && !meta && !e.shiftKey) {
          const tcMap: Record<string, string> = { r: 'red', y: 'orange', g: 'green', b: 'blue', p: 'purple', d: 'default' };
          if (tcMap[low]) {
            e.preventDefault();
            applyFormatToSelected({ type: 'color', key: tcMap[low] });
            return;
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    selectedId,
    selectedNode,
    editingId,
    noteModalNodeId,
    tableModalNodeId,
    editingConnId,
    editingSummaryId,
    drilledId,
    connectingFromId,
    formatBrush,
    contextMenu,
    clipboardNode,
    centerView,
  ]);

  const contextNode = contextMenu && contextMenu.nodeId !== 'ROOT' ? findNode(doc.nodes, contextMenu.nodeId) : null;
  const tableModalNode = tableModalNodeId ? findNode(doc.nodes, tableModalNodeId) : null;

  // Compute rendered cross-node connections (routes cleanly outside same-side siblings)
  const renderedConnections = useMemo(() => {
    return connections
      .map((conn) => {
        const a = boxById.get(conn.fromId);
        const b = boxById.get(conn.toId);
        if (!a || !b) return null;
        const sameRightSide = a.side === 'right' && b.side === 'right' && Math.abs(a.x - b.x) < 120;
        const sameLeftSide = a.side === 'left' && b.side === 'left' && Math.abs(a.x - b.x) < 120;

        let sx: number;
        let sy: number;
        let ex: number;
        let ey: number;
        let cx: number;
        let cy: number;

        if (sameRightSide) {
          sx = a.x + a.w + 4;
          sy = a.y + a.h / 2;
          ex = b.x + b.w + 8;
          ey = b.y + b.h / 2;
          cx = Math.max(a.x + a.w, b.x + b.w) + Math.min(115, Math.max(66, Math.abs(ey - sy) * 0.42));
          cy = (sy + ey) / 2;
        } else if (sameLeftSide) {
          sx = a.x - 4;
          sy = a.y + a.h / 2;
          ex = b.x - 8;
          ey = b.y + b.h / 2;
          cx = Math.min(a.x, b.x) - Math.min(115, Math.max(66, Math.abs(ey - sy) * 0.42));
          cy = (sy + ey) / 2;
        } else {
          const ax = a.x + a.w / 2;
          const ay = a.y + a.h / 2;
          const bx = b.x + b.w / 2;
          const by = b.y + b.h / 2;
          const dx = bx - ax;
          const dy = by - ay;
          const len = Math.max(1, Math.hypot(dx, dy));
          sx = ax + (dx / len) * Math.min(a.w / 2, len / 3);
          sy = ay + (dy / len) * Math.min(a.h / 2, len / 3);
          ex = bx - (dx / len) * Math.min(b.w / 2 + 6, len / 3);
          ey = by - (dy / len) * Math.min(b.h / 2 + 6, len / 3);
          const bow = Math.min(90, Math.max(38, len * 0.22));
          cx = (sx + ex) / 2 - (dy / len) * bow;
          cy = (sy + ey) / 2 + (dx / len) * bow;
        }

        const midX = 0.25 * sx + 0.5 * cx + 0.25 * ex;
        const midY = 0.25 * sy + 0.5 * cy + 0.25 * ey;
        return {
          conn,
          d: `M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}`,
          midX,
          midY,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [connections, boxById]);

  // Compute rendered summary brackets
  const renderedSummaries = useMemo(() => {
    return summaries
      .map((sum) => {
        const box = boxById.get(sum.targetNodeId);
        const rect = subtreeBounds.get(sum.targetNodeId);
        if (!box || !rect) return null;
        const braceSide: 'left' | 'right' | 'up' | 'down' =
          structure.family === 'org_down'
            ? 'down'
            : structure.family === 'org_up'
              ? 'up'
              : box.side === 'left'
                ? 'left'
                : 'right';
        const geom = curlyBracePath(braceSide, rect);
        return { sum, braceSide, ...geom };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [summaries, boxById, subtreeBounds, structure.family]);

  return (
    <div
      ref={stageRef}
      className={`mindmap-stage ${panning ? 'panning' : ''} ${palette.isDark ? 'mm-dark-canvas' : ''}`}
      data-testid="mindmap-stage"
      data-structure-family={structure.family}
      data-node-shape={structure.nodeShape}
      data-line-style={structure.lineStyle}
      data-theme-id={palette.id}
      style={{ background: effectiveBg }}
      onPointerDown={(e) => {
        if (
          (e.target as HTMLElement).closest(
            '.mm-node-box, .mm-stem-badge, .mm-add-child-badge, .mm-right-toolbar-host, .mindmap-bottom-dock, .mm-context-menu, .mm-floating-pill, .mm-modal-card'
          )
        ) {
          return;
        }
        setContextMenu(null);
        setPanning(true);
        panOrigin.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
      }}
      onPointerMove={(e) => {
        if (!panning || !panOrigin.current) return;
        setPan({
          x: panOrigin.current.panX + (e.clientX - panOrigin.current.x),
          y: panOrigin.current.panY + (e.clientY - panOrigin.current.y),
        });
      }}
      onPointerUp={() => {
        setPanning(false);
        panOrigin.current = null;
      }}
      onWheel={(e) => {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          setScale((s) =>
            Math.max(0.3, Math.min(2.5, Number((s + (e.deltaY < 0 ? 0.08 : -0.08)).toFixed(2))))
          );
        } else {
          setPan((p) => ({ x: p.x - e.deltaX, y: p.y - e.deltaY }));
        }
      }}
    >
      {/* Active Mode Banner: Connection Mode or Format Painter */}
      {(connectingFromId || formatBrush) && (
        <div
          className="mm-mode-banner"
          data-testid="mm-mode-banner"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {connectingFromId ? (
            <>
              <span>连线模式：请点击另一个节点绘制关联连线</span>
              <button type="button" onClick={() => setConnectingFromId(null)}>
                取消
              </button>
            </>
          ) : (
            <>
              <span>
                格式刷已开启{formatBrush?.continuous ? '（连续模式）' : ''}：点击目标节点应用样式
              </span>
              <button type="button" onClick={() => onSetFormatBrush(null)}>
                退出
              </button>
            </>
          )}
        </div>
      )}

      {/* Right-Edge Vertical 3-Slot Toolbar (100% Zoom Slider / 结构 / 配色) */}
      <MindmapRightToolbar
        scale={scale}
        structure={structure}
        themeId={palette.id}
        customBg={customBg}
        historyStructures={historyStructures}
        historyThemes={historyThemes}
        onChangeScale={setScale}
        onCenterFit={() => centerView(true)}
        onChangeStructure={onChangeStructure}
        onChangeTheme={onChangeTheme}
        onChangeCustomBg={onChangeCustomBg}
        onSaveDefaultStructure={onSaveDefaultStructure}
        onSaveDefaultTheme={onSaveDefaultTheme}
      />

      {/* Transformed Canvas Layer */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          transformOrigin: '0 0',
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
        }}
      >
        {/* SVG Layer: Bus-Trunk Edges + Summary Braces + Cross-Node Arrows */}
        <svg
          style={{
            position: 'absolute',
            left: bounds.minX - 300,
            top: bounds.minY - 300,
            width: bounds.maxX - bounds.minX + 600,
            height: bounds.maxY - bounds.minY + 600,
            overflow: 'visible',
            pointerEvents: 'none',
          }}
        >
          <defs>
            <marker
              id="mm-conn-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6.5"
              markerHeight="6.5"
              orient="auto-start-reverse"
            >
              <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#5856d6" />
            </marker>
          </defs>
          <g transform={`translate(${-(bounds.minX - 300)}, ${-(bounds.minY - 300)})`}>
            {edges.map((edge) => (
              <path
                key={edge.id}
                d={edge.d}
                fill="none"
                stroke={edge.color}
                strokeWidth={edge.strokeWidth || 1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}

            {renderedSummaries.map((item) => (
              <path
                key={`brace-${item.sum.id}`}
                data-testid={`mm-summary-brace-${item.sum.targetNodeId}`}
                d={item.d}
                fill="none"
                stroke={palette.isDark ? '#8c8ef0' : '#5856d6'}
                strokeWidth={1.7}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}

            {renderedConnections.map((item) => (
              <path
                key={`conn-${item.conn.id}`}
                data-testid={`mm-connection-path-${item.conn.id}`}
                d={item.d}
                fill="none"
                stroke="#5856d6"
                strokeWidth={1.7}
                strokeDasharray="6 4"
                markerEnd="url(#mm-conn-arrow)"
              />
            ))}
          </g>
        </svg>

        {/* Cross-node Connection Labels */}
        {renderedConnections.map(({ conn, midX, midY }) => (
          <div
            key={`conn-lbl-${conn.id}`}
            className="mm-floating-pill mm-conn-label"
            data-testid={`mm-connection-label-${conn.id}`}
            style={{ left: midX, top: midY, transform: 'translate(-50%, -50%)' }}
            onPointerDown={(e) => e.stopPropagation()}
          >
            {editingConnId === conn.id ? (
              <input
                autoFocus
                value={connDraft}
                onChange={(e) => setConnDraft(e.target.value)}
                onBlur={() => {
                  onUpdateConnections(
                    connections.map((c) => (c.id === conn.id ? { ...c, label: connDraft.trim() || '关联' } : c))
                  );
                  setEditingConnId(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === 'Escape') (e.currentTarget as HTMLInputElement).blur();
                }}
                className="mm-pill-inline-input"
              />
            ) : (
              <span
                onClick={() => {
                  setEditingConnId(conn.id);
                  setConnDraft(conn.label || '关联');
                }}
              >
                {conn.label || '关联'}
              </span>
            )}
            <button
              type="button"
              className="mm-pill-x"
              title="删除连线"
              onClick={() => onUpdateConnections(connections.filter((c) => c.id !== conn.id))}
            >
              <X size={11} />
            </button>
          </div>
        ))}

        {/* Summary Text Pills */}
        {renderedSummaries.map(({ sum, braceSide, labelX, labelY }) => {
          const transform =
            braceSide === 'left'
              ? 'translate(-100%, -50%)'
              : braceSide === 'down' || braceSide === 'up'
                ? 'translate(-50%, -50%)'
                : 'translate(0%, -50%)';
          return (
            <div
              key={`sum-lbl-${sum.id}`}
              className="mm-floating-pill mm-summary-pill"
              data-testid={`mm-summary-pill-${sum.targetNodeId}`}
              style={{ left: labelX, top: labelY, transform }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              {editingSummaryId === sum.id ? (
                <input
                  autoFocus
                  value={summaryDraft}
                  onChange={(e) => setSummaryDraft(e.target.value)}
                  onBlur={() => {
                    onUpdateSummaries(
                      summaries.map((s) => (s.id === sum.id ? { ...s, text: summaryDraft.trim() || '概要' } : s))
                    );
                    setEditingSummaryId(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === 'Escape') (e.currentTarget as HTMLInputElement).blur();
                  }}
                  className="mm-pill-inline-input"
                />
              ) : (
                <span
                  onClick={() => {
                    setEditingSummaryId(sum.id);
                    setSummaryDraft(sum.text);
                  }}
                >
                  {sum.text}
                </span>
              )}
              <button
                type="button"
                className="mm-pill-x"
                title="删除概要"
                onClick={() => onUpdateSummaries(summaries.filter((s) => s.id !== sum.id))}
              >
                <X size={11} />
              </button>
            </div>
          );
        })}

        {/* Positioned Mindmap Nodes (Natural DOM width + Real DOM-measured coords!) */}
        {boxes.map((box) => {
          const isSelected = selectedId === box.id;
          const isHovered = hoveredId === box.id;
          const isEditing = editingId === box.id;
          const isDropOver = dropTargetId === box.id && draggingNodeId !== box.id;
          const isConnectSource = connectingFromId === box.id;
          const n = box.node;

          const cleanText = box.isRoot ? rootTitle : stripHtml(n?.html || '');
          const isSearchHit = Boolean(
            findQuery.trim() && cleanText.toLowerCase().includes(findQuery.trim().toLowerCase())
          );

          const isTallContent = Boolean(n?.note || n?.table || (n?.images && n.images.length > 0) || box.h > 56);
          const radius =
            structure.nodeShape === 'rect'
              ? 6
              : box.isRoot
                ? isTallContent
                  ? 22
                  : 999
                : box.depth === 1
                  ? isTallContent
                    ? 16
                    : 999
                  : isTallContent
                    ? 12
                    : 18;

          const hasFilledLeafBg = !box.isRoot && box.depth >= 2 && palette.l2Bg !== 'transparent';
          const boxBg = box.isRoot
            ? palette.rootBg
            : box.depth === 1
              ? palette.l1Bg
              : palette.l2Bg;
          const boxFg = box.isRoot
            ? palette.rootFg
            : box.depth === 1
              ? palette.l1Fg
              : palette.leafFg;
          const boxBorder = box.isRoot
            ? palette.rootBorder || 'none'
            : box.depth === 1
              ? palette.l1Border !== 'transparent'
                ? `1.2px solid ${palette.l1Border}`
                : 'none'
              : palette.l2Border !== 'transparent'
                ? `1px solid ${palette.l2Border}`
                : 'none';

          // contoured double-ring selection halo (matches border-radius cleanly!)
          const ringShadow = isSelected
            ? `0 0 0 2px ${effectiveBg}, 0 0 0 3.6px ${palette.selectedBorder}`
            : isConnectSource
              ? `0 0 0 2px ${effectiveBg}, 0 0 0 3.5px #5856d6`
              : isSearchHit
                ? `0 0 0 2px ${effectiveBg}, 0 0 0 3.5px #f59e0b`
                : isHovered
                  ? `0 0 0 1.2px ${palette.selectedBorder}`
                  : 'none';

          const padding = box.isRoot
            ? palette.pureMinimal && palette.rootBg === 'transparent'
              ? '8px 18px'
              : '11px 28px'
            : box.depth === 1
              ? palette.pureMinimal
                ? '7px 16px'
                : '8px 18px'
              : hasFilledLeafBg
                ? '6px 14px'
                : '5px 12px';

          const displayHtml = n
            ? findQuery.trim()
              ? highlightSearchInHtml(sanitizeInlineHtml(n.html), findQuery)
              : sanitizeInlineHtml(n.html)
            : '';

          // Exact stem-mounted badge coordinate (directly on the outgoing connector stem!)
          const badgePos = (() => {
            if (box.childDir === 'left') {
              return { left: box.x - 21, top: box.y + box.h / 2 - 9 };
            }
            if (box.childDir === 'down') {
              const cx = box.depth >= 1 && (structure.family === 'org_down' || structure.family === 'tree_right')
                ? box.x + Math.min(26, box.w / 2)
                : box.x + box.w / 2;
              return { left: cx - 9, top: box.y + box.h + 4 };
            }
            if (box.childDir === 'up') {
              const cx = box.depth >= 1 && structure.family === 'org_up'
                ? box.x + Math.min(26, box.w / 2)
                : box.x + box.w / 2;
              return { left: cx - 9, top: box.y - 22 };
            }
            return { left: box.x + box.w + 4, top: box.y + box.h / 2 - 9 };
          })();

          const hasKids = Boolean(n && n.children.length > 0);
          const isCollapsed = Boolean(n?.collapsed && hasKids);

          return (
            <React.Fragment key={box.id}>
              <div
                ref={(el) => {
                  if (el) nodeElsRef.current.set(box.id, el);
                  else nodeElsRef.current.delete(box.id);
                }}
                className={`mm-node-box ${isSelected ? 'selected' : ''} ${isDropOver ? 'drop-over' : ''}`}
                data-testid={`mm-node-${box.id}`}
                style={{
                  left: box.x,
                  top: box.y,
                  width: 'max-content',
                  maxWidth: box.isRoot ? 360 : 300,
                  background: boxBg,
                  color: boxFg,
                  border: boxBorder,
                  borderRadius: radius,
                  padding,
                  fontSize: box.isRoot ? 18 : box.depth === 1 ? 15 : 14,
                  fontWeight: box.isRoot ? 500 : 400,
                  lineHeight: 1.48,
                  boxShadow: ringShadow,
                  cursor: connectingFromId || formatBrush ? 'crosshair' : 'pointer',
                }}
                draggable={!box.isRoot && !isEditing}
                onMouseEnter={() => setHoveredId(box.id)}
                onMouseLeave={() => setHoveredId((curr) => (curr === box.id ? null : curr))}
                onDragStart={(e) => {
                  if (box.isRoot) return;
                  setDraggingNodeId(box.id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', box.id);
                }}
                onDragOver={(e) => {
                  if (!draggingNodeId || draggingNodeId === box.id) return;
                  e.preventDefault();
                  setDropTargetId(box.id);
                }}
                onDragLeave={() => {
                  if (dropTargetId === box.id) setDropTargetId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggingNodeId && draggingNodeId !== box.id) {
                    onReparentNode(draggingNodeId, box.id);
                  }
                  setDraggingNodeId(null);
                  setDropTargetId(null);
                }}
                onDragEnd={() => {
                  setDraggingNodeId(null);
                  setDropTargetId(null);
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  setContextMenu(null);

                  if (connectingFromId) {
                    if (connectingFromId !== box.id) {
                      const nextConn: MindmapConnection = {
                        id: uid('conn'),
                        fromId: connectingFromId,
                        toId: box.id,
                        label: '关联',
                      };
                      onUpdateConnections([...connections, nextConn]);
                      onToast('已创建关联连线');
                    }
                    setConnectingFromId(null);
                    setSelectedId(box.id);
                    return;
                  }

                  if (formatBrush && n) {
                    onPatchNode(n.id, applyFormatBrushToNode(n, formatBrush), true);
                    if (!formatBrush.continuous) onSetFormatBrush(null);
                    onToast('已应用格式刷');
                    setSelectedId(box.id);
                    return;
                  }

                  const clozeEl = (e.target as HTMLElement).closest('.cloze-mask') as HTMLElement | null;
                  if (clozeEl) {
                    clozeEl.classList.toggle('cloze-revealed');
                    setSelectedId(box.id);
                    return;
                  }

                  setSelectedId(box.id);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setSelectedId(box.id);
                  setContextMenu({ x: e.clientX, y: e.clientY, nodeId: box.id });
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  startEditing(box.id);
                }}
              >
                {isEditing ? (
                  <input
                    autoFocus
                    className="mm-inline-input"
                    value={editDraft}
                    style={{ color: boxFg, minWidth: 90 }}
                    onChange={(e) => setEditDraft(e.target.value)}
                    onBlur={commitEdit}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === 'Enter') commitEdit();
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                  />
                ) : (
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: box.isRoot ? 'center' : 'flex-start',
                        gap: 6,
                      }}
                    >
                      {n && n.checked !== null && n.checked !== undefined && (
                        <button
                          type="button"
                          className={`todo-checkbox ${n.checked ? 'checked' : ''}`}
                          style={{ width: 15, height: 15, marginTop: 0, flexShrink: 0 }}
                          onClick={(e) => {
                            e.stopPropagation();
                            onPatchNode(n.id, { checked: !n.checked }, true);
                          }}
                        >
                          {n.checked && <Check size={10} strokeWidth={3} />}
                        </button>
                      )}
                      {n?.icon && <span style={{ fontSize: 15, flexShrink: 0 }}>{n.icon}</span>}
                      {box.isRoot ? (
                        <span style={{ whiteSpace: 'pre-wrap' }}>{rootTitle}</span>
                      ) : (
                        <span
                          className={n?.checked ? 'is-done' : ''}
                          style={{
                            textDecoration: n?.checked ? 'line-through' : undefined,
                            opacity: n?.checked ? 0.62 : 1,
                            wordBreak: 'break-word',
                          }}
                          dangerouslySetInnerHTML={{
                            __html: displayHtml || '<span style="opacity:0.45">未命名主题</span>',
                          }}
                        />
                      )}
                    </div>

                    {/* vertical-line Note */}
                    {n?.note && (
                      <div
                        className="mm-node-note"
                        style={{
                          marginTop: 5,
                          paddingLeft: 8,
                          borderLeft: `2px solid ${palette.isDark ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.18)'}`,
                          fontSize: 12,
                          color: palette.noteFg,
                          lineHeight: 1.48,
                          wordBreak: 'break-word',
                        }}
                      >
                        {n.note}
                      </div>
                    )}

                    {/* Compact Inline Table preview inside Mindmap node */}
                    {n?.table && (
                      <div
                        className="mm-node-table-preview"
                        data-testid={`mm-node-table-${n.id}`}
                        title="点击编辑表格"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(n.id);
                          setTableModalNodeId(n.id);
                        }}
                      >
                        <table>
                          <tbody>
                            {n.table.rows.slice(0, 4).map((r, ri) => (
                              <tr key={ri}>
                                {r.slice(0, 4).map((cell, ci) => (
                                  <td key={ci}>{cell || ' '}</td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Node Images */}
                    {n?.images && n.images.length > 0 && (
                      <div style={{ display: 'flex', gap: 5, marginTop: 6, flexWrap: 'wrap' }}>
                        {n.images.slice(0, 3).map((img, idx) => (
                          <div
                            key={img.id}
                            style={{
                              position: 'relative',
                              width: 54,
                              height: 44,
                              borderRadius: 6,
                              overflow: 'hidden',
                              border: '1px solid rgba(0,0,0,0.1)',
                              cursor: 'zoom-in',
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenLightbox(img.id);
                            }}
                          >
                            <img
                              src={img.src}
                              alt={img.name}
                              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                              onLoad={measureAllNodes}
                            />
                            {idx === 2 && n.images!.length > 3 && (
                              <div
                                style={{
                                  position: 'absolute',
                                  inset: 0,
                                  background: 'rgba(0,0,0,0.48)',
                                  color: '#fff',
                                  fontSize: 11,
                                  display: 'grid',
                                  placeItems: 'center',
                                  fontWeight: 600,
                                }}
                              >
                                +{n.images!.length - 3}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Stem-Mounted Circle Badge (Count when collapsed / − on hover / + on selected leaf!) */}
              {!box.isRoot && n && (isCollapsed || (hasKids && (isSelected || isHovered))) && (
                <button
                  type="button"
                  className="mm-stem-badge"
                  title={isCollapsed ? `展开 ${box.hiddenChildrenCount} 条下级主题` : '折叠下级主题 (⌘+.)'}
                  style={{
                    left: badgePos.left,
                    top: badgePos.top,
                    background: isCollapsed ? palette.badgeBg : effectiveBg,
                    color: isCollapsed ? palette.badgeFg : palette.selectedBorder,
                    borderColor: isCollapsed ? palette.badgeBg : palette.line,
                  }}
                  onMouseEnter={() => setHoveredId(box.id)}
                  onMouseLeave={() => setHoveredId((curr) => (curr === box.id ? null : curr))}
                  onClick={(e) => {
                    e.stopPropagation();
                    onPatchNode(n.id, { collapsed: !n.collapsed }, false);
                  }}
                >
                  {isCollapsed ? box.hiddenChildrenCount : <Minus size={11} strokeWidth={2.5} />}
                </button>
              )}

              {/* Quick + Add Child Circle on Selected Node (sits cleanly on stem for leaf, or beside stem if hasKids) */}
              {isSelected && !isEditing && (!hasKids || isCollapsed) && (
                <button
                  type="button"
                  className="mm-stem-badge mm-add-child-badge"
                  title="添加子主题 (Tab)"
                  style={{
                    left:
                      isCollapsed && box.childDir === 'right'
                        ? badgePos.left + 22
                        : isCollapsed && box.childDir === 'left'
                          ? badgePos.left - 22
                          : badgePos.left,
                    top:
                      isCollapsed && box.childDir === 'down'
                        ? badgePos.top + 22
                        : isCollapsed && box.childDir === 'up'
                          ? badgePos.top - 22
                          : badgePos.top,
                    background: palette.badgeBg,
                    color: palette.badgeFg,
                    borderColor: palette.badgeBg,
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    const newId = onAddChild(box.isRoot ? drilledId : box.id);
                    setSelectedId(newId);
                    setEditingId(newId);
                    setEditDraft('');
                  }}
                >
                  <Plus size={11} strokeWidth={2.8} />
                </button>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Note Editing Floating Card */}
      {noteModalNodeId && (
        <div
          className="mm-modal-card"
          data-testid="mm-note-editor-card"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <strong style={{ fontSize: 13 }}>编辑节点描述</strong>
            <button type="button" className="icon-btn sm" onClick={() => setNoteModalNodeId(null)}>
              <X size={14} />
            </button>
          </div>
          <textarea
            autoFocus
            rows={3}
            value={noteDraft}
            placeholder="输入节点描述（在导图节点下方以竖线引用样式展示）..."
            onChange={(e) => setNoteDraft(e.target.value)}
            style={{
              width: '100%',
              borderRadius: 7,
              border: '1px solid var(--border)',
              background: 'var(--bg-subtle)',
              color: 'var(--text-primary)',
              padding: 8,
              fontSize: 13,
              resize: 'vertical',
              outline: 0,
            }}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
            <button type="button" className="btn-ghost" onClick={() => setNoteModalNodeId(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                onPatchNode(noteModalNodeId, { note: noteDraft.trim() }, true);
                setNoteModalNodeId(null);
              }}
            >
              保存描述
            </button>
          </div>
        </div>
      )}

      {/* Table Editing Floating Card inside Mindmap */}
      {tableModalNode && tableModalNode.table && (
        <div
          className="mm-modal-card mm-table-modal-card"
          data-testid="mm-table-editor-card"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600 }}>
              <Table2 size={14} />
              <span>编辑节点表格 · {stripHtml(tableModalNode.html) || '未命名主题'}</span>
            </div>
            <button type="button" className="icon-btn sm" onClick={() => setTableModalNodeId(null)}>
              <X size={14} />
            </button>
          </div>
          <InlineTableEditor
            table={tableModalNode.table}
            compact
            onChange={(nextTbl) => onPatchNode(tableModalNode.id, { table: nextTbl }, false)}
            onDelete={() => {
              onPatchNode(tableModalNode.id, { table: null }, true);
              setTableModalNodeId(null);
              onToast('已删除表格');
            }}
          />
        </div>
      )}

      {/* Dark 12-Item Right-Click Context Menu */}
      {contextMenu && (
        <MindmapContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          node={contextNode}
          isRoot={contextMenu.nodeId === 'ROOT'}
          hasClipboard={Boolean(clipboardNode)}
          onClose={() => setContextMenu(null)}
          onInsertSibling={() => {
            if (contextMenu.nodeId === 'ROOT') return;
            const newId = onAddSibling(contextMenu.nodeId);
            setSelectedId(newId);
            setEditingId(newId);
            setEditDraft('');
          }}
          onInsertChild={() => {
            const newId = onAddChild(contextMenu.nodeId === 'ROOT' ? drilledId : contextMenu.nodeId);
            setSelectedId(newId);
            setEditingId(newId);
            setEditDraft('');
          }}
          onInsertParent={() => {
            if (contextMenu.nodeId === 'ROOT') return;
            const newParentId = onInsertParent(contextMenu.nodeId);
            if (newParentId) {
              setSelectedId(newParentId);
              setEditingId(newParentId);
              setEditDraft('');
            }
          }}
          onCopy={() => handleCopySelected(contextMenu.nodeId)}
          onCut={() => handleCutSelected(contextMenu.nodeId)}
          onPaste={() => handlePasteToSelected(contextMenu.nodeId)}
          onDuplicate={() => {
            if (contextMenu.nodeId === 'ROOT') return;
            const dupId = onDuplicateNode(contextMenu.nodeId);
            if (dupId) setSelectedId(dupId);
          }}
          onDeleteOnlyCurrent={() => {
            if (contextMenu.nodeId === 'ROOT') return;
            onDeleteOnlyCurrent(contextMenu.nodeId);
            setSelectedId('ROOT');
          }}
          onDeleteSubtree={() => {
            if (contextMenu.nodeId === 'ROOT') return;
            onDeleteNode(contextMenu.nodeId);
            setSelectedId('ROOT');
          }}
          onToggleCollapseChildren={() => {
            if (!contextNode || !contextNode.children.length) return;
            onPatchNode(contextNode.id, { collapsed: !contextNode.collapsed }, false);
          }}
          onToggleCollapseSiblings={() => {
            if (contextMenu.nodeId === 'ROOT') return;
            onToggleSiblingsCollapsed(contextMenu.nodeId);
          }}
          onDrillInto={() => {
            if (contextMenu.nodeId === 'ROOT') return;
            onDrillInto(contextMenu.nodeId);
          }}
        />
      )}

      {/* Dark Bottom Floating Formatting Dock */}
      <MindmapBottomDock
        selectedNode={selectedNode}
        isRootSelected={selectedId === 'ROOT'}
        formatBrush={formatBrush}
        connectingFromId={connectingFromId}
        hasSummary={Boolean(selectedSummary)}
        onFormatNode={applyFormatToSelected}
        onToggleFormatBrush={handleToggleFormatBrush}
        onToggleTodo={() => {
          if (!selectedNode) return;
          onPatchNode(
            selectedNode.id,
            { checked: selectedNode.checked === null || selectedNode.checked === undefined ? false : null },
            true
          );
        }}
        onToggleCloze={() => applyFormatToSelected({ type: 'cloze' })}
        onToggleTable={handleToggleTable}
        onOpenNoteEditor={() => {
          if (!selectedNode) return;
          setNoteModalNodeId(selectedNode.id);
          setNoteDraft(selectedNode.note || '');
        }}
        onAddImage={() => selectedNode && onTriggerImagePicker(selectedNode.id)}
        onOpenLinkInput={(url) => applyFormatToSelected({ type: 'link', url })}
        onToggleCode={() => applyFormatToSelected({ type: 'code' })}
        onStartConnection={() => {
          if (connectingFromId) {
            setConnectingFromId(null);
            return;
          }
          setConnectingFromId(selectedId);
          onToast('请点击目标节点以创建关联连线');
        }}
        onToggleSummary={handleToggleSummary}
        onOpenMoreMenu={(x, y) => setContextMenu({ x, y, nodeId: selectedId })}
      />
    </div>
  );
};
