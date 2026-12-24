import React, { useRef, useState } from 'react';
import {
  AlignLeft,
  ArrowLeft,
  Brackets,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  Code2,
  Heading1,
  Heading2,
  Highlighter,
  ImagePlus,
  IndentDecrease,
  IndentIncrease,
  MoreHorizontal,
  Paperclip,
  Plus,
  RotateCcw,
  Smile,
  Table2,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  DisplaySettings,
  DocAttachment,
  DocItem,
  FeatureSwitches,
  FormatBrush,
  OutlineNode,
} from '../types';
import {
  countStats,
  findNode,
  flattenVisible,
  stripHtml,
} from '../utils/tree';
import {
  applyFormatBrushToNode,
  applyInlineFormatToElement,
  applyWholeNodeFormat,
  extractNodeFormatBrush,
  getCaretOffset,
  insertInlineHtmlAtCaret,
  sanitizeInlineHtml,
  setCaretOffset,
  splitHtmlAtCaret,
  tryMarkdownShortcut,
  type InlineFormatAction,
} from '../utils/richText';
import {
  parseClipboardToOutline,
} from '../utils/clipboardPaste';
import { FloatingFormatBar } from './FloatingFormatBar';
import { EditableNodeText } from './outline/EditableNodeText';
import { AutoResizeTextarea } from './outline/AutoResizeTextarea';
import { TopicActionMenu } from './TopicActionMenu';
import { createDefaultTable, InlineTableEditor } from './InlineTableEditor';
import { useOutlineSelection } from '../features/editor/useOutlineSelection';
import { useFloatingFormatBar } from '../features/editor/useFloatingFormatBar';
import { useOutlineFocusRequest } from '../features/editor/useOutlineFocusRequest';
import { useTocSpy } from '../features/editor/useTocSpy';
import { useOutlineDrag } from '../features/editor/useOutlineDrag';
import { removeImage, reorderImages, resizeImage } from '../features/editor/imageOps';

interface OutlineEditorProps {
  doc: DocItem;
  drilledId: string | null;
  activeAttachmentId: string | null;
  display: DisplaySettings;
  features: FeatureSwitches;
  findQuery: string;
  renderEpoch: number;
  focusRequest: { nodeId: string; field?: 'text' | 'note'; offset?: number; seq: number } | null;
  activeTocNodeId: string | null;
  formatBrush: FormatBrush | null;
  outlinerZoom: number;
  onActiveTocChange: (nodeId: string | null) => void;
  onSetFormatBrush: (brush: FormatBrush | null) => void;
  onChangeOutlinerZoom: (next: number) => void;
  onUpdateTitle: (title: string) => void;
  onSelectDrill: (nodeId: string | null) => void;
  onOpenAttachment: (attId: string) => void;
  onTriggerUploadMd: () => void;
  onUpdateNodeHtml: (nodeId: string, html: string, recordUndo?: boolean) => void;
  onPatchNode: (nodeId: string, patch: Partial<OutlineNode>, recordUndo?: boolean) => void;
  onEnterSplit: (nodeId: string, beforeHtml: string, afterHtml: string, atStart: boolean) => void;
  onPasteNodes: (
    nodeId: string,
    pastedNodes: OutlineNode[],
    ctx: { replaceCurrent: boolean; beforeHtml: string; afterHtml: string; atStart: boolean }
  ) => void;
  onBackspaceAtStart: (nodeId: string) => void;
  onIndent: (nodeId: string) => void;
  onOutdent: (nodeId: string) => void;
  onMoveUp: (nodeId: string) => void;
  onMoveDown: (nodeId: string) => void;
  onMoveDrag: (dragId: string, targetId: string, position: 'before' | 'after' | 'child') => void;
  onDuplicateNode: (nodeId: string) => void;
  onDeleteOnlyCurrent: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onToggleSiblingsCollapsed: (nodeId: string) => void;
  onExpandToLevel: (level: 1 | 2 | 3) => void;
  onBatchAction: (
    ids: string[],
    action: 'delete' | 'indent' | 'outdent' | 'todo' | 'highlight'
  ) => void;
  onExportBranch: (nodeId: string) => void;
  onCopyNodeLink: (nodeId: string) => void;
  onAddImagesToNode: (nodeId: string, files: File[]) => void;
  onTriggerImagePicker: (nodeId: string) => void;
  onOpenLightbox: (imageId: string) => void;
  onRequestFocus: (nodeId: string, field?: 'text' | 'note', offset?: number) => void;
  onToast: (msg: string) => void;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  tocScrollLockUntil: React.MutableRefObject<number>;
}

interface SlashMenuState {
  nodeId: string;
  x: number;
  y: number;
}

export const OutlineEditor: React.FC<OutlineEditorProps> = ({
  doc,
  drilledId,
  activeAttachmentId,
  display,
  features,
  findQuery,
  renderEpoch,
  focusRequest,
  formatBrush,
  outlinerZoom,
  onActiveTocChange,
  onSetFormatBrush,
  onChangeOutlinerZoom,
  onUpdateTitle,
  onSelectDrill,
  onOpenAttachment,
  onTriggerUploadMd,
  onUpdateNodeHtml,
  onPatchNode,
  onEnterSplit,
  onPasteNodes,
  onBackspaceAtStart,
  onIndent,
  onOutdent,
  onMoveUp,
  onMoveDown,
  onMoveDrag,
  onDuplicateNode,
  onDeleteOnlyCurrent,
  onDeleteNode,
  onToggleSiblingsCollapsed,
  onExpandToLevel,
  onBatchAction,
  onExportBranch,
  onCopyNodeLink,
  onAddImagesToNode,
  onTriggerImagePicker,
  onOpenLightbox,
  onRequestFocus,
  onToast,
  scrollContainerRef,
  tocScrollLockUntil,
}) => {
  const editorRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const noteRefs = useRef<Map<string, HTMLTextAreaElement>>(new Map());
  const rowRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const composingRef = useRef(false);

  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);
  const [editingNoteIds, setEditingNoteIds] = useState<Set<string>>(new Set());
  const [topicMenu, setTopicMenu] = useState<{ nodeId: string; x: number; y: number } | null>(null);
  const [slashMenu, setSlashMenu] = useState<SlashMenuState | null>(null);
  const [dropFileNodeId, setDropFileNodeId] = useState<string | null>(null);

  const drilledNode = drilledId ? findNode(doc.nodes, drilledId) : null;
  const rootNodes = drilledNode ? drilledNode.children : doc.nodes;
  const visibleFlat = flattenVisible(doc.nodes, drilledId);
  const stats = countStats(doc.nodes);

  const { selectedNodeIds, clearMultiSelect, extendMultiSelect, selectRange } = useOutlineSelection({
    visibleFlat,
    onBatchAction,
    onToast,
  });

  const { floatBar, setFloatBar, savedRangeRef, refreshFloatingBar } = useFloatingFormatBar({
    docNodes: doc.nodes,
    showHoverToolbar: features.showHoverToolbar,
    editorRefs,
    resetKey: `${doc.id}|${drilledId ?? ''}`,
  });

  const { dragState, beginDrag } = useOutlineDrag({
    rowRefs,
    onMoveDrag,
    onSelectDrill,
  });

  useOutlineFocusRequest({
    focusRequest,
    editorRefs,
    noteRefs,
    setEditingNoteIds,
    setFocusedNodeId,
  });

  useTocSpy({
    scrollContainerRef,
    rowRefs,
    tocScrollLockUntil,
    onActiveTocChange,
  });

  React.useEffect(() => {
    clearMultiSelect();
  }, [doc.id, drilledId, clearMultiSelect]);

  const handleApplyInlineFormat = (action: InlineFormatAction) => {
    if (!floatBar) return;
    const el = editorRefs.current.get(floatBar.nodeId);
    if (!el) return;
    const updatedHtml = applyInlineFormatToElement(el, action, savedRangeRef.current);
    onUpdateNodeHtml(floatBar.nodeId, updatedHtml, true);
    requestAnimationFrame(refreshFloatingBar);
  };

  const toggleNodeTable = (nodeId: string) => {
    const n = findNode(doc.nodes, nodeId);
    if (!n) return;
    if (n.table) {
      onPatchNode(nodeId, { table: null }, true);
      onToast('已删除表格');
    } else {
      onPatchNode(nodeId, { table: createDefaultTable() }, true);
      onToast('已插入表格');
    }
  };

  const activateFormatBrushFrom = (nodeId: string, continuous: boolean) => {
    const n = findNode(doc.nodes, nodeId);
    if (!n) return;
    onSetFormatBrush(extractNodeFormatBrush(n, continuous));
    onToast(continuous ? '已开启连续格式刷，点击主题行应用（Esc 退出）' : '已复制主题样式，点击目标主题行应用');
  };

  // Image resize drag handler
  const startImageResize = (nodeId: string, imgId: string, startX: number, initialWidth: number) => {
    const onMove = (e: PointerEvent) => {
      const nextW = initialWidth + (e.clientX - startX);
      const node = findNode(doc.nodes, nodeId);
      if (!node?.images) return;
      onPatchNode(nodeId, { images: resizeImage(node.images, imgId, nextW) }, false);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const reorderImage = (nodeId: string, idx: number, dir: -1 | 1) => {
    const node = findNode(doc.nodes, nodeId);
    if (!node?.images) return;
    const next = reorderImages(node.images, idx, dir);
    if (!next) return;
    onPatchNode(nodeId, { images: next }, true);
  };

  const deleteImage = (nodeId: string, imgId: string) => {
    const node = findNode(doc.nodes, nodeId);
    if (!node?.images) return;
    onPatchNode(nodeId, { images: removeImage(node.images, imgId) }, true);
  };

  const renderBranch = (node: OutlineNode, depth: number): React.ReactNode => {
    const hasChildren = node.children.length > 0;
    const isCollapsed = Boolean(node.collapsed && hasChildren);
    const isFocused = focusedNodeId === node.id;
    const isMultiSelected = selectedNodeIds.has(node.id);
    const isMenuOpen = topicMenu?.nodeId === node.id;
    const isDragging = dragState?.nodeId === node.id;
    const isDropChild = dragState?.target?.targetId === node.id && dragState.target.position === 'child';
    const hasTodo = node.checked !== null && node.checked !== undefined;
    const isFinished = node.checked === true;
    const showNote =
      display.noteDisplay !== 'hidden' && (Boolean(node.note) || editingNoteIds.has(node.id));
    const hasImages = Boolean(node.images && node.images.length > 0);
    const hasTable = Boolean(node.table);
    const hasSubArea = showNote || hasTable || hasImages || (!isCollapsed && hasChildren);

    return (
      <div
        key={node.id}
        className={`outline-branch ${isFocused ? 'is-focused-branch' : ''}`}
        data-node-id={node.id}
      >
        <div
          ref={(el) => {
            if (el) rowRefs.current.set(node.id, el);
            else rowRefs.current.delete(node.id);
          }}
          className={[
            'outline-row',
            node.heading ? `is-h${node.heading}` : '',
            isCollapsed ? 'has-collapsed-children' : '',
            isMenuOpen ? 'menu-open' : '',
            isDragging ? 'is-dragging' : '',
            isMultiSelected ? 'is-multi-selected' : '',
            isDropChild || dropFileNodeId === node.id ? 'drop-child-target' : '',
            isFinished ? 'is-finished' : '',
            formatBrush ? 'brush-target' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          data-testid="outline-row"
          data-row-id={node.id}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            window.getSelection()?.removeAllRanges();
            setFloatBar(null);
            setSlashMenu(null);
            setTopicMenu({ nodeId: node.id, x: e.clientX, y: e.clientY });
          }}
          onClick={(e) => {
            // Format Painter click apply
            if (formatBrush) {
              e.preventDefault();
              e.stopPropagation();
              onPatchNode(node.id, applyFormatBrushToNode(node, formatBrush), true);
              if (!formatBrush.continuous) onSetFormatBrush(null);
              onToast('已应用格式刷');
              return;
            }
            // Shift+Click range multi-select
            if (e.shiftKey) {
              e.preventDefault();
              selectRange(node.id, focusedNodeId);
              return;
            }
            if (selectedNodeIds.size > 0) {
              clearMultiSelect();
            }
          }}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('Files')) {
              e.preventDefault();
              setDropFileNodeId(node.id);
            }
          }}
          onDragLeave={() => {
            if (dropFileNodeId === node.id) setDropFileNodeId(null);
          }}
          onDrop={(e) => {
            setDropFileNodeId(null);
            const files = [...(e.dataTransfer.files || [])].filter((f) => f.type.startsWith('image/'));
            if (files.length > 0) {
              e.preventDefault();
              e.stopPropagation();
              onAddImagesToNode(node.id, files);
            }
          }}
        >
          {/* Left Hover Controls: ⋯ and ▾/▸ */}
          <div className="node-left-actions">
            <button
              type="button"
              className="node-action-btn node-more-btn"
              title="主题操作菜单"
              aria-label={`操作 ${stripHtml(node.html) || '主题'}`}
              data-testid="node-more-btn"
              onClick={(e) => {
                e.stopPropagation();
                window.getSelection()?.removeAllRanges();
                setFloatBar(null);
                const r = e.currentTarget.getBoundingClientRect();
                setTopicMenu({ nodeId: node.id, x: r.left, y: r.bottom + 4 });
              }}
            >
              <MoreHorizontal size={14} />
            </button>
            {hasChildren ? (
              <button
                type="button"
                className="node-action-btn"
                title={isCollapsed ? '展开子主题 (⌘+.)' : '折叠子主题 (⌘+.)'}
                aria-label={isCollapsed ? '展开' : '折叠'}
                data-testid="node-collapse-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onPatchNode(node.id, { collapsed: !node.collapsed }, false);
                }}
              >
                {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
              </button>
            ) : (
              <span style={{ width: 18 }} />
            )}
          </div>

          {/* Bullet Dot / Collapsed Halo / Custom Emoji Icon */}
          <button
            type="button"
            className="node-bullet-btn"
            data-testid="node-bullet-btn"
            title="点击聚焦此主题；按住拖拽调整顺序与层级"
            aria-label={`聚焦 ${stripHtml(node.html) || '主题'}`}
            onPointerDown={(e) => beginDrag(e, node)}
          >
            {node.icon ? (
              <span className="bullet-emoji">{node.icon}</span>
            ) : (
              <span className="bullet-halo">
                <span className="bullet-dot" />
              </span>
            )}
          </button>

          {/* Optional Todo Checkbox */}
          {hasTodo && (
            <button
              type="button"
              className={`node-checkbox ${isFinished ? 'checked' : ''}`}
              aria-label={isFinished ? '标记为未完成' : '标记为已完成'}
              data-testid="node-checkbox"
              onClick={(e) => {
                e.stopPropagation();
                onPatchNode(node.id, { checked: !isFinished }, true);
              }}
            >
              {isFinished && <Check size={11} strokeWidth={3} />}
            </button>
          )}

          {/* Main Editable Text */}
          <div className="node-main">
            <EditableNodeText
              node={node}
              renderEpoch={renderEpoch}
              findQuery={findQuery}
              placeholder={depth === 0 && rootNodes.length === 1 ? '输入主题内容，按 Enter 新建、Tab 缩进、/ 快速菜单...' : ''}
              registerRef={(el) => {
                if (el) editorRefs.current.set(node.id, el);
                else editorRefs.current.delete(node.id);
              }}
              onFocus={() => {
                setFocusedNodeId(node.id);
                onActiveTocChange(node.id);
              }}
              onCompositionStart={() => {
                composingRef.current = true;
              }}
              onCompositionEnd={(el) => {
                composingRef.current = false;
                onUpdateNodeHtml(node.id, sanitizeInlineHtml(el.innerHTML), false);
              }}
              onInput={(el) => {
                if (composingRef.current) return;
                const clean = sanitizeInlineHtml(el.innerHTML);
                if (features.markdownShortcuts) {
                  const mdPatch = tryMarkdownShortcut(clean);
                  if (mdPatch) {
                    const nextPatch: Partial<OutlineNode> = {};
                    if (mdPatch.heading) nextPatch.heading = mdPatch.heading;
                    if (mdPatch.checked !== undefined) nextPatch.checked = mdPatch.checked;
                    if (mdPatch.html !== undefined) nextPatch.html = mdPatch.html;
                    onPatchNode(node.id, nextPatch, true);
                    requestAnimationFrame(() => {
                      const targetEl = editorRefs.current.get(node.id);
                      if (targetEl) {
                        targetEl.innerHTML = mdPatch.html ?? '';
                        setCaretOffset(targetEl, (targetEl.textContent || '').length);
                      }
                    });
                    return;
                  }
                }
                if (features.showSlashMenu && (el.textContent || '') === '/') {
                  const r = el.getBoundingClientRect();
                  setSlashMenu({ nodeId: node.id, x: r.left, y: r.bottom + 4 });
                } else if (slashMenu?.nodeId === node.id) {
                  setSlashMenu(null);
                }
                onUpdateNodeHtml(node.id, clean, false);
              }}
              onPaste={(e) => {
                const items = [...(e.clipboardData?.items || [])];
                const imgFiles = items
                  .filter((i) => i.type.startsWith('image/'))
                  .map((i) => i.getAsFile())
                  .filter((f): f is File => Boolean(f));
                const rawHtml = e.clipboardData?.getData('text/html') || '';
                const rawPlain = e.clipboardData?.getData('text/plain') || '';
                const isMubuRichPaste = rawHtml.includes('mm-editor-clipboard') || rawHtml.includes('data-json=');

                if (imgFiles.length > 0 && !isMubuRichPaste && !rawPlain.trim()) {
                  e.preventDefault();
                  onAddImagesToNode(node.id, imgFiles);
                  return;
                }

                const parsed = parseClipboardToOutline(e.clipboardData);
                if (!parsed) return;

                const el = e.currentTarget;
                if (parsed.kind === 'inline') {
                  e.preventDefault();
                  const updated = insertInlineHtmlAtCaret(el, parsed.html);
                  onUpdateNodeHtml(node.id, updated, true);
                  return;
                }

                // Structured multi-node or rich-node paste (Mubu Outliner/Mindmap, HTML lists, Markdown, indented text)
                const { before, after } = splitHtmlAtCaret(el);
                const caret = getCaretOffset(el);
                const beforeText = stripHtml(before).trim();
                const afterText = stripHtml(after).trim();
                const currentTextEmpty = !beforeText && !afterText;

                const first = parsed.nodes[0];
                const isSimpleSingle =
                  parsed.nodes.length === 1 &&
                  first.children.length === 0 &&
                  !first.note?.trim() &&
                  !first.heading &&
                  (first.checked === null || first.checked === undefined) &&
                  !first.icon &&
                  !(first.images && first.images.length > 0) &&
                  !first.table;

                if (isSimpleSingle && !currentTextEmpty) {
                  e.preventDefault();
                  const updated = insertInlineHtmlAtCaret(el, first.html);
                  onUpdateNodeHtml(node.id, updated, true);
                  return;
                }

                e.preventDefault();
                setSlashMenu(null);
                const replaceCurrent =
                  currentTextEmpty &&
                  !node.note?.trim() &&
                  !(node.images && node.images.length > 0) &&
                  !node.table &&
                  node.children.length === 0;

                onPasteNodes(node.id, parsed.nodes, {
                  replaceCurrent,
                  beforeHtml: before,
                  afterHtml: after,
                  atStart: caret === 0 && Boolean(afterText),
                });
              }}
              onKeyDown={(e, el) => {
                if (composingRef.current) return;
                const mod = e.metaKey || e.ctrlKey;
                const low = e.key.toLowerCase();

                if (e.key === 'Escape') {
                  if (slashMenu) {
                    e.preventDefault();
                    setSlashMenu(null);
                    return;
                  }
                  if (formatBrush) {
                    e.preventDefault();
                    onSetFormatBrush(null);
                    return;
                  }
                  if (selectedNodeIds.size > 0) {
                    e.preventDefault();
                    clearMultiSelect();
                    return;
                  }
                }

                // Shift+Enter -> edit node note/description
                if (e.key === 'Enter' && e.shiftKey && !mod) {
                  e.preventDefault();
                  onRequestFocus(node.id, 'note');
                  return;
                }

                // Cmd+Enter -> toggle strikethrough / todo completion
                if (e.key === 'Enter' && mod) {
                  e.preventDefault();
                  if (hasTodo) {
                    onPatchNode(node.id, { checked: !isFinished }, true);
                  } else {
                    const updated = applyWholeNodeFormat(sanitizeInlineHtml(el.innerHTML), { type: 'strike' });
                    onUpdateNodeHtml(node.id, updated, true);
                  }
                  return;
                }

                // Enter -> split at caret
                if (e.key === 'Enter' && !mod && !e.altKey) {
                  e.preventDefault();
                  setSlashMenu(null);
                  const caret = getCaretOffset(el);
                  const { before, after } = splitHtmlAtCaret(el);
                  onEnterSplit(node.id, before, after, caret === 0 && (el.textContent || '').length > 0);
                  return;
                }

                // Tab / Shift+Tab -> Indent / Outdent
                if (e.key === 'Tab') {
                  e.preventDefault();
                  if (e.shiftKey) onOutdent(node.id);
                  else onIndent(node.id);
                  return;
                }

                // Backspace at start of node
                if (e.key === 'Backspace' && !mod) {
                  const sel = window.getSelection();
                  if (sel && sel.isCollapsed && getCaretOffset(el) === 0) {
                    e.preventDefault();
                    onBackspaceAtStart(node.id);
                    return;
                  }
                }

                // Reorder siblings: Cmd+Shift+ArrowUp / Down
                if (mod && e.shiftKey && e.key === 'ArrowUp') {
                  e.preventDefault();
                  onMoveUp(node.id);
                  return;
                }
                if (mod && e.shiftKey && e.key === 'ArrowDown') {
                  e.preventDefault();
                  onMoveDown(node.id);
                  return;
                }

                // Multi-select rows: Shift+ArrowUp / Down (when no text range selected or already multi-selecting)
                if (!mod && e.shiftKey && !e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
                  const sel = window.getSelection();
                  if (selectedNodeIds.size > 0 || !sel || sel.isCollapsed) {
                    e.preventDefault();
                    extendMultiSelect(node.id, e.key === 'ArrowUp' ? -1 : 1);
                    return;
                  }
                }

                // Collapse / expand current node (Cmd+.) or siblings (Cmd+Shift+.)
                if (mod && e.key === '.') {
                  e.preventDefault();
                  if (e.shiftKey) {
                    onToggleSiblingsCollapsed(node.id);
                  } else if (hasChildren) {
                    onPatchNode(node.id, { collapsed: !node.collapsed }, false);
                  }
                  return;
                }

                // Expand to level 1/2/3: Cmd+Alt+1 / 2 / 3
                if (mod && e.altKey && ['1', '2', '3'].includes(e.key)) {
                  e.preventDefault();
                  onExpandToLevel(Number(e.key) as 1 | 2 | 3);
                  return;
                }

                // Duplicate node: Cmd+D
                if (mod && !e.shiftKey && !e.altKey && low === 'd') {
                  e.preventDefault();
                  onDuplicateNode(node.id);
                  return;
                }

                // Drill in / out: Cmd+] / Cmd+[
                if (mod && e.key === ']') {
                  e.preventDefault();
                  onSelectDrill(node.id);
                  return;
                }
                if (mod && e.key === '[') {
                  e.preventDefault();
                  if (drilledId) onSelectDrill(null);
                  return;
                }

                // Todo: Cmd+Shift+L (add/remove) & Cmd+Shift+K (toggle done)
                if (mod && e.shiftKey && !e.altKey && low === 'l') {
                  e.preventDefault();
                  onPatchNode(node.id, { checked: hasTodo ? null : false }, true);
                  return;
                }
                if (mod && e.shiftKey && !e.altKey && low === 'k') {
                  e.preventDefault();
                  onPatchNode(node.id, { checked: !isFinished }, true);
                  return;
                }

                // Cloze 挖空: Cmd+Shift+X
                if (mod && e.shiftKey && !e.altKey && low === 'x') {
                  e.preventDefault();
                  const updated = applyInlineFormatToElement(el, { type: 'cloze' });
                  onUpdateNodeHtml(node.id, updated, true);
                  return;
                }

                // Table: Cmd+Alt+T
                if (mod && e.altKey && !e.shiftKey && low === 't') {
                  e.preventDefault();
                  toggleNodeTable(node.id);
                  return;
                }

                // Format Painter: Cmd+Shift+C (copy) / Cmd+Shift+V (apply)
                if (mod && e.shiftKey && !e.altKey && low === 'c') {
                  e.preventDefault();
                  activateFormatBrushFrom(node.id, false);
                  return;
                }
                if (mod && e.shiftKey && !e.altKey && low === 'v' && formatBrush) {
                  e.preventDefault();
                  onPatchNode(node.id, applyFormatBrushToNode(node, formatBrush), true);
                  if (!formatBrush.continuous) onSetFormatBrush(null);
                  onToast('已应用格式刷');
                  return;
                }

                // 7 Highlight shortcuts: Cmd+Alt+Y/R/H/G/B/P/C
                if (mod && e.altKey && !e.shiftKey) {
                  const hlMap: Record<string, string> = {
                    y: 'yellow',
                    r: 'red',
                    h: 'gray',
                    g: 'green',
                    b: 'blue',
                    p: 'pink',
                    c: 'cyan',
                  };
                  const hlKey = hlMap[low];
                  if (hlKey) {
                    e.preventDefault();
                    const updated = applyInlineFormatToElement(el, { type: 'highlight', key: hlKey });
                    onUpdateNodeHtml(node.id, updated, true);
                    return;
                  }
                }

                // 6 Text Color shortcuts: Alt+R/Y/G/B/P/D
                if (e.altKey && !mod && !e.shiftKey) {
                  const tcMap: Record<string, string> = {
                    r: 'red',
                    y: 'orange',
                    g: 'green',
                    b: 'blue',
                    p: 'purple',
                    d: 'default',
                  };
                  const tcKey = tcMap[low];
                  if (tcKey) {
                    e.preventDefault();
                    const updated = applyInlineFormatToElement(el, { type: 'color', key: tcKey });
                    onUpdateNodeHtml(node.id, updated, true);
                    return;
                  }
                }

                // Inline shortcuts: Cmd+B / I / U and Opt+L (code)
                if (mod && !e.shiftKey && !e.altKey && ['b', 'i', 'u'].includes(low)) {
                  e.preventDefault();
                  const map = { b: 'bold', i: 'italic', u: 'underline' } as const;
                  const updated = applyInlineFormatToElement(el, { type: map[low as 'b' | 'i' | 'u'] });
                  onUpdateNodeHtml(node.id, updated, true);
                  return;
                }
                if (e.altKey && !mod && low === 'l') {
                  e.preventDefault();
                  const updated = applyInlineFormatToElement(el, { type: 'code' });
                  onUpdateNodeHtml(node.id, updated, true);
                  return;
                }

                // ArrowUp / ArrowDown across visible rows
                if (!mod && !e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
                  const idx = visibleFlat.findIndex((item) => item.node.id === node.id);
                  const nextIdx = e.key === 'ArrowUp' ? idx - 1 : idx + 1;
                  if (nextIdx >= 0 && nextIdx < visibleFlat.length) {
                    const sel = window.getSelection();
                    const caret = getCaretOffset(el);
                    const total = (el.textContent || '').length;
                    const singleLine = el.getBoundingClientRect().height < 42;
                    if (
                      sel?.isCollapsed &&
                      (singleLine || (e.key === 'ArrowUp' && caret === 0) || (e.key === 'ArrowDown' && caret >= total))
                    ) {
                      e.preventDefault();
                      onRequestFocus(visibleFlat[nextIdx].node.id, 'text');
                    }
                  }
                }
              }}
            />
          </div>
        </div>

        {/* Sub-area: Note + Inline Table + Images + Children */}
        {hasSubArea && (
          <div className="node-sub-area">
            {showNote && (
              <div className={`node-note-wrap ${display.noteDisplay === 'first-line' ? 'clamp-1' : ''}`}>
                <AutoResizeTextarea
                  ref={(ta) => {
                    if (ta) noteRefs.current.set(node.id, ta);
                    else noteRefs.current.delete(node.id);
                  }}
                  value={node.note || ''}
                  placeholder="添加描述备注..."
                  onChange={(val) => onPatchNode(node.id, { note: val }, false)}
                  onBlur={() => {
                    if (!node.note?.trim()) {
                      setEditingNoteIds((prev) => {
                        const next = new Set(prev);
                        next.delete(node.id);
                        return next;
                      });
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' || (e.key === 'Enter' && (e.metaKey || e.ctrlKey))) {
                      e.preventDefault();
                      onRequestFocus(node.id, 'text');
                    }
                  }}
                />
              </div>
            )}

            {hasTable && node.table && (
              <InlineTableEditor
                table={node.table}
                onChange={(nextTbl) => onPatchNode(node.id, { table: nextTbl }, false)}
                onDelete={() => {
                  onPatchNode(node.id, { table: null }, true);
                  onToast('已删除表格');
                }}
              />
            )}

            {hasImages && (
              <div className={`node-images-grid ${display.thumbnailMode ? 'thumb-mode' : ''}`}>
                {node.images!.map((img, imgIdx) => (
                  <div
                    key={img.id}
                    className="node-image-card"
                    data-testid="node-image-card"
                    style={{ width: display.thumbnailMode ? 120 : img.width || 290 }}
                  >
                    <img
                      src={img.src}
                      alt={img.name}
                      draggable={false}
                      onClick={() => onOpenLightbox(img.id)}
                    />
                    <div className="node-image-overlay">
                      <button
                        type="button"
                        className="img-ov-btn"
                        title="放大预览"
                        onClick={() => onOpenLightbox(img.id)}
                      >
                        <ZoomIn size={13} />
                      </button>
                      {node.images!.length > 1 && imgIdx > 0 && (
                        <button
                          type="button"
                          className="img-ov-btn"
                          title="向左移动"
                          onClick={() => reorderImage(node.id, imgIdx, -1)}
                        >
                          <ChevronLeft size={13} />
                        </button>
                      )}
                      {node.images!.length > 1 && imgIdx < node.images!.length - 1 && (
                        <button
                          type="button"
                          className="img-ov-btn"
                          title="向右移动"
                          onClick={() => reorderImage(node.id, imgIdx, 1)}
                        >
                          <ChevronRight size={13} />
                        </button>
                      )}
                      <button
                        type="button"
                        className="img-ov-btn danger"
                        title="删除图片"
                        onClick={() => deleteImage(node.id, img.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    {!display.thumbnailMode && (
                      <div
                        className="img-resize-handle"
                        title="拖拽调整图片宽度"
                        onPointerDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          startImageResize(node.id, img.id, e.clientX, img.width || 290);
                        }}
                      />
                    )}
                  </div>
                ))}
              </div>
            )}

            {!isCollapsed && hasChildren && (
              <div className="outline-children">
                {node.children.map((child) => renderBranch(child, depth + 1))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const activeMenuNode = topicMenu ? findNode(doc.nodes, topicMenu.nodeId) : null;

  return (
    <div
      ref={scrollContainerRef}
      className={`outline-scroll ${display.paperMode ? '' : 'flat-mode'}`}
      data-testid="outline-scroll"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          clearMultiSelect();
          if (rootNodes.length > 0) {
            onRequestFocus(rootNodes[rootNodes.length - 1].id, 'text');
          }
        }
      }}
    >
      {/* Format Painter Active Banner in Outliner */}
      {formatBrush && (
        <div className="mm-mode-banner outline-mode-banner" data-testid="outline-brush-banner">
          <span>
            格式刷已开启{formatBrush.continuous ? '（连续模式）' : ''}：点击任意主题行应用样式
          </span>
          <button type="button" onClick={() => onSetFormatBrush(null)}>
            退出 (Esc)
          </button>
        </div>
      )}

      <div
        className={`doc-paper ${display.fluidWidth ? 'fluid' : ''} ${display.paperMode ? '' : 'no-paper'}`}
        data-testid="doc-paper"
        style={outlinerZoom !== 1 ? ({ zoom: outlinerZoom } as React.CSSProperties) : undefined}
      >
        {drilledNode ? (
          <div className="drilled-header">
            <button
              type="button"
              className="drilled-back"
              data-testid="drilled-back-btn"
              onClick={() => onSelectDrill(null)}
            >
              <ArrowLeft size={14} />
              <span>返回「{doc.title || '无标题文档'}」</span>
            </button>
            <div className="drilled-title">
              {drilledNode.icon ? `${drilledNode.icon} ` : ''}
              {stripHtml(drilledNode.html) || '未命名主题'}
            </div>
            {drilledNode.note && (
              <div style={{ marginTop: 6, fontSize: 13.5, color: 'var(--text-muted)' }}>
                {drilledNode.note}
              </div>
            )}
          </div>
        ) : (
          <>
            <input
              type="text"
              className="doc-title-input"
              data-testid="doc-title-input"
              placeholder="请输入标题"
              value={doc.title}
              onChange={(e) => onUpdateTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && rootNodes.length > 0) {
                  e.preventDefault();
                  onRequestFocus(rootNodes[0].id, 'text', 0);
                }
              }}
            />

            <div className="doc-attachments-row" data-testid="doc-attachments-row">
              {doc.attachments.length === 0 ? (
                <button
                  type="button"
                  className="attachment-add-btn"
                  data-testid="upload-md-empty-btn"
                  title="仅支持上传 Markdown (.md) 文件并在右侧分栏打开预览"
                  onClick={onTriggerUploadMd}
                >
                  <CloudUpload size={14} strokeWidth={1.75} />
                  <span>上传文件 (.md)</span>
                </button>
              ) : (
                <>
                  {doc.attachments.map((att: DocAttachment) => {
                    const isOpen = activeAttachmentId === att.id;
                    return (
                      <button
                        key={att.id}
                        type="button"
                        className={`attachment-pill ${isOpen ? 'active' : ''}`}
                        data-testid="attachment-pill"
                        data-att-name={att.name}
                        title={`在右侧打开预览 ${att.name}`}
                        onClick={() => onOpenAttachment(att.id)}
                      >
                        <Paperclip size={13} strokeWidth={1.8} style={{ flexShrink: 0 }} />
                        <span className="att-name">{att.name}</span>
                        <ChevronRight size={13} style={{ flexShrink: 0, opacity: 0.7 }} />
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    className="attachment-add-btn"
                    data-testid="upload-md-plus-btn"
                    title="上传新的 Markdown (.md) 文件"
                    aria-label="上传 Markdown 文件"
                    onClick={onTriggerUploadMd}
                  >
                    <Plus size={15} strokeWidth={1.9} />
                  </button>
                </>
              )}
            </div>
          </>
        )}

        <div className="outline-tree" data-testid="outline-tree">
          {rootNodes.map((n) => renderBranch(n, 0))}
        </div>

        <div className="doc-bottom-stats" data-testid="doc-bottom-stats">
          当前文档 {stats.topics} 条主题　共 {stats.chars} 字
        </div>
      </div>

      {/* Outliner Zoom Indicator Pill (appears when zoomed via ⌘+ / ⌘-) */}
      {outlinerZoom !== 1 && (
        <div className="outliner-zoom-pill" data-testid="outliner-zoom-pill">
          <button
            type="button"
            className="icon-btn sm"
            title="缩小 (⌘-)"
            onClick={() => onChangeOutlinerZoom(Math.max(0.7, +(outlinerZoom - 0.1).toFixed(2)))}
          >
            <ZoomOut size={14} />
          </button>
          <span style={{ fontSize: 12.5, fontWeight: 500, minWidth: 42, textAlign: 'center' }}>
            {Math.round(outlinerZoom * 100)}%
          </span>
          <button
            type="button"
            className="icon-btn sm"
            title="放大 (⌘+)"
            onClick={() => onChangeOutlinerZoom(Math.min(1.6, +(outlinerZoom + 0.1).toFixed(2)))}
          >
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            className="icon-btn sm"
            title="恢复 100% (⌘0)"
            data-testid="outliner-zoom-reset"
            onClick={() => onChangeOutlinerZoom(1)}
          >
            <RotateCcw size={13} />
          </button>
        </div>
      )}

      {/* Multi-Select Floating Batch Toolbar */}
      {selectedNodeIds.size >= 2 && (
        <div className="multi-select-bar" data-testid="multi-select-bar">
          <span style={{ fontSize: 12.5, fontWeight: 500, padding: '0 6px' }}>
            已选 {selectedNodeIds.size} 条主题
          </span>
          <span className="mm-dock-sep" />
          <button
            type="button"
            className="mm-dock-btn"
            title="批量缩进 (Tab)"
            onClick={() => onBatchAction([...selectedNodeIds], 'indent')}
          >
            <IndentIncrease size={15} />
          </button>
          <button
            type="button"
            className="mm-dock-btn"
            title="批量提级 (⇧+Tab)"
            onClick={() => onBatchAction([...selectedNodeIds], 'outdent')}
          >
            <IndentDecrease size={15} />
          </button>
          <button
            type="button"
            className="mm-dock-btn"
            title="批量切换待办"
            onClick={() => onBatchAction([...selectedNodeIds], 'todo')}
          >
            <CheckSquare size={15} />
          </button>
          <button
            type="button"
            className="mm-dock-btn"
            title="批量黄色荧光笔"
            onClick={() => onBatchAction([...selectedNodeIds], 'highlight')}
          >
            <Highlighter size={15} />
          </button>
          <button
            type="button"
            className="mm-dock-btn"
            style={{ color: '#ff7875' }}
            title="批量删除 (Delete)"
            data-testid="multi-delete-btn"
            onClick={() => {
              onBatchAction([...selectedNodeIds], 'delete');
              clearMultiSelect();
            }}
          >
            <Trash2 size={15} />
          </button>
          <button
            type="button"
            className="mm-dock-btn"
            title="取消多选 (Esc)"
            onClick={clearMultiSelect}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Floating Selection Format Toolbar */}
      {floatBar && (
        <FloatingFormatBar
          state={floatBar}
          hasFormatBrush={Boolean(formatBrush)}
          onFormat={handleApplyInlineFormat}
          onSetHeading={(lvl) => {
            onPatchNode(floatBar.nodeId, { heading: lvl }, true);
            setFloatBar((fb) => (fb ? { ...fb, heading: lvl } : null));
          }}
          onToggleFormatBrush={(continuous) => {
            if (formatBrush && formatBrush.continuous === continuous) {
              onSetFormatBrush(null);
            } else {
              activateFormatBrushFrom(floatBar.nodeId, continuous);
            }
          }}
          onToggleTodo={() => {
            const node = findNode(doc.nodes, floatBar.nodeId);
            if (!node) return;
            const nextChecked = node.checked === null || node.checked === undefined ? false : null;
            onPatchNode(floatBar.nodeId, { checked: nextChecked }, true);
            setFloatBar((fb) => (fb ? { ...fb, hasTodo: nextChecked !== null } : null));
          }}
          onToggleTable={() => {
            const id = floatBar.nodeId;
            toggleNodeTable(id);
            setFloatBar(null);
          }}
          onEditNote={() => {
            const id = floatBar.nodeId;
            setFloatBar(null);
            onRequestFocus(id, 'note');
          }}
          onAddImage={() => {
            const id = floatBar.nodeId;
            setFloatBar(null);
            onTriggerImagePicker(id);
          }}
          onSetIcon={(emoji) => {
            onPatchNode(floatBar.nodeId, { icon: emoji }, true);
          }}
          onFocusNode={() => {
            const id = floatBar.nodeId;
            setFloatBar(null);
            onSelectDrill(id);
          }}
          onCopyLink={() => onCopyNodeLink(floatBar.nodeId)}
          onExportBranch={() => onExportBranch(floatBar.nodeId)}
          onDeleteNode={() => {
            const id = floatBar.nodeId;
            setFloatBar(null);
            onDeleteNode(id);
          }}
        />
      )}

      {/* Single Topic '...' Menu */}
      {topicMenu && activeMenuNode && (
        <TopicActionMenu
          node={activeMenuNode}
          x={topicMenu.x}
          y={topicMenu.y}
          onClose={() => setTopicMenu(null)}
          onApplyColor={(key) => {
            onUpdateNodeHtml(
              activeMenuNode.id,
              applyWholeNodeFormat(activeMenuNode.html, { type: 'color', key }),
              true
            );
          }}
          onApplyHighlight={(key) => {
            onUpdateNodeHtml(
              activeMenuNode.id,
              applyWholeNodeFormat(activeMenuNode.html, { type: 'highlight', key }),
              true
            );
          }}
          onCopyFormatBrush={() => activateFormatBrushFrom(activeMenuNode.id, false)}
          onFocusNode={() => onSelectDrill(activeMenuNode.id)}
          onToggleCollapse={() => onPatchNode(activeMenuNode.id, { collapsed: !activeMenuNode.collapsed }, false)}
          onEditNote={() => onRequestFocus(activeMenuNode.id, 'note')}
          onAddImage={() => onTriggerImagePicker(activeMenuNode.id)}
          onToggleTodo={() =>
            onPatchNode(
              activeMenuNode.id,
              { checked: activeMenuNode.checked === null || activeMenuNode.checked === undefined ? false : null },
              true
            )
          }
          onToggleCloze={() =>
            onUpdateNodeHtml(
              activeMenuNode.id,
              applyWholeNodeFormat(activeMenuNode.html, { type: 'cloze' }),
              true
            )
          }
          onToggleTable={() => toggleNodeTable(activeMenuNode.id)}
          onSetIcon={(emoji) => onPatchNode(activeMenuNode.id, { icon: emoji }, true)}
          onDuplicate={() => onDuplicateNode(activeMenuNode.id)}
          onCopyLink={() => onCopyNodeLink(activeMenuNode.id)}
          onExportBranch={() => onExportBranch(activeMenuNode.id)}
          onDeleteOnlyCurrent={() => onDeleteOnlyCurrent(activeMenuNode.id)}
          onDelete={() => onDeleteNode(activeMenuNode.id)}
        />
      )}

      {/* Slash '/' Quick Menu */}
      {slashMenu && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 75 }} onClick={() => setSlashMenu(null)} />
          <div
            className="menu-popover"
            data-testid="slash-menu"
            style={{ left: slashMenu.x, top: Math.min(slashMenu.y, window.innerHeight - 330), width: 214 }}
          >
            <div style={{ padding: '4px 10px 6px', fontSize: 11.5, color: 'var(--text-muted)' }}>
              快速插入
            </div>
            {[
              {
                label: '一级标题 H1',
                icon: <Heading1 size={15} />,
                run: () => onPatchNode(slashMenu.nodeId, { html: '', heading: 1 }, true),
              },
              {
                label: '二级标题 H2',
                icon: <Heading2 size={15} />,
                run: () => onPatchNode(slashMenu.nodeId, { html: '', heading: 2 }, true),
              },
              {
                label: '待办事项',
                icon: <CheckSquare size={15} />,
                run: () => onPatchNode(slashMenu.nodeId, { html: '', checked: false }, true),
              },
              {
                label: '插入表格',
                icon: <Table2 size={15} />,
                run: () => onPatchNode(slashMenu.nodeId, { html: '', table: createDefaultTable() }, true),
              },
              {
                label: '挖空记忆块',
                icon: <Brackets size={15} />,
                run: () =>
                  onPatchNode(
                    slashMenu.nodeId,
                    { html: '<span class="cloze-mask" data-cloze="1" title="点击显示或隐藏挖空内容">待背诵关键词</span>' },
                    true
                  ),
              },
              {
                label: '添加描述备注',
                icon: <AlignLeft size={15} />,
                run: () => {
                  onPatchNode(slashMenu.nodeId, { html: '' }, true);
                  onRequestFocus(slashMenu.nodeId, 'note');
                },
              },
              {
                label: '添加图片',
                icon: <ImagePlus size={15} />,
                run: () => {
                  onPatchNode(slashMenu.nodeId, { html: '' }, true);
                  onTriggerImagePicker(slashMenu.nodeId);
                },
              },
              {
                label: '添加主题图标 🔥',
                icon: <Smile size={15} />,
                run: () => onPatchNode(slashMenu.nodeId, { html: '', icon: '🔥' }, true),
              },
              {
                label: '行内代码片段',
                icon: <Code2 size={15} />,
                run: () => onPatchNode(slashMenu.nodeId, { html: '<code class="inline-code">code</code>' }, true),
              },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                className="menu-item"
                onClick={() => {
                  item.run();
                  setSlashMenu(null);
                  onRequestFocus(slashMenu.nodeId, 'text');
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {/* Drag & Drop Live Visual Indicators */}
      {dragState && (
        <>
          {dragState.target && dragState.target.position !== 'child' && (
            <div
              className="drag-drop-line"
              style={{
                top: dragState.target.lineTop,
                left: dragState.target.lineLeft,
                width: dragState.target.lineWidth,
              }}
            />
          )}
          <div
            className="drag-ghost-pill"
            style={{ left: dragState.pointerX + 14, top: dragState.pointerY + 12 }}
          >
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {dragState.label}
            </span>
            {dragState.subtreeCount > 1 && (
              <span className="drag-ghost-count">{dragState.subtreeCount} 条</span>
            )}
          </div>
        </>
      )}
    </div>
  );
};
