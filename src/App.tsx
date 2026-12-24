import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Search, X } from 'lucide-react';
import type {
  AppState,
  DisplaySettings,
  DocAttachment,
  DocItem,
  DocSnapshot,
  FeatureSwitches,
  FormatBrush,
  MindmapConnection,
  MindmapStructureConfig,
  MindmapSummary,
  MindmapThemeId,
  OutlineImage,
  OutlineNode,
  TemplateItem,
} from './types';
import { createDailyDoc, createSeedState, formatDateKey } from './data/seed';
import {
  DEFAULT_MINDMAP_STRUCTURE,
  resolveMindmapStructure,
  resolveMindmapTheme,
  sameStructure,
} from './data/mindmapPresets';
import { loadAppState, saveAppState } from './storage';
import {
  appendChild,
  appendChildren,
  cloneSubtree,
  cloneTree,
  collectAllImages,
  countSubtreeNodes,
  createNode,
  deleteOnlyCurrentNode,
  expandAncestorsOf,
  expandToLevel,
  findNode,
  findParentAndIndex,
  flattenVisible,
  getLastNodeInTree,
  getNodePath,
  indentNode,
  insertFirstChild,
  insertFirstChildren,
  insertParentAbove,
  insertSiblingAfter,
  insertSiblingBefore,
  insertSiblingsAfter,
  insertSiblingsBefore,
  moveNodeDown,
  moveNodeToTarget,
  moveNodeUp,
  outdentNode,
  removeNode,
  replaceNodeWithNodes,
  setAllCollapsed,
  stripHtml,
  toggleSiblingsCollapsed,
  uid,
  updateNode,
} from './utils/tree';
import { applyWholeNodeFormat } from './utils/richText';
import { markdownToNodes, nodesToMarkdown, opmlToNodes, plainTextToNodes, triggerDownload } from './utils/exportImport';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { OutlineEditor } from './components/OutlineEditor';
import { RightToc } from './components/RightToc';
import { FilePreviewPane } from './components/FilePreviewPane';
import { MindmapView } from './components/MindmapView';
import { ImageLightbox } from './components/ImageLightbox';
import { TemplateGalleryModal } from './components/TemplateGalleryModal';
import { WebDAVModal } from './components/WebDAVModal';
import { loadSyncConfig, syncNow, type WebDAVConfig } from './webdavSync';
import {
  ExportImportModal,
  GlobalSearchModal,
  HistoryDrawer,
  PresentationOverlay,
  ShareModal,
  ShortcutsDrawer,
  TutorialModal,
} from './components/Modals';

interface UndoEntry {
  title: string;
  nodes: OutlineNode[];
}

export const App: React.FC = () => {
  const [state, setState] = useState<AppState>(() => createSeedState());
  const [hydrated, setHydrated] = useState(false);
  const [syncConfig, setSyncConfig] = useState<WebDAVConfig | null>(null);

  // Per-doc UI ephemeral state
  const [drilledId, setDrilledId] = useState<string | null>(null);
  const [activeAttachmentId, setActiveAttachmentId] = useState<string | null>(null);
  const [previewWidthPct, setPreviewWidthPct] = useState<number>(46);
  const [resizingSplit, setResizingSplit] = useState(false);

  // Find bar
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findHitIdx, setFindHitIdx] = useState(0);

  // Focus & force-sync epoch (increments on undo/redo/split/format)
  const [renderEpoch, setRenderEpoch] = useState(0);
  const [focusRequest, setFocusRequest] = useState<{
    nodeId: string;
    field?: 'text' | 'note';
    offset?: number;
    seq: number;
  } | null>(null);
  const [activeTocNodeId, setActiveTocNodeId] = useState<string | null>(null);
  const [tocCollapsedIds, setTocCollapsedIds] = useState<Set<string>>(new Set());
  const [formatBrush, setFormatBrush] = useState<FormatBrush | null>(null);
  const [outlinerZoom, setOutlinerZoom] = useState<number>(1);

  // Modals / Drawers / Lightbox / Toast
  const [lightboxImageId, setLightboxImageId] = useState<string | null>(null);
  const [modal, setModal] = useState<'tutorial' | 'shortcuts' | 'share' | 'history' | 'export' | 'search' | 'present' | 'templates' | 'webdav' | null>(null);
  const [templateTargetFolderId, setTemplateTargetFolderId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Undo / Redo stacks keyed by docId
  const undoMapRef = useRef<Map<string, UndoEntry[]>>(new Map());
  const redoMapRef = useRef<Map<string, UndoEntry[]>>(new Map());
  const [, setHistoryVersion] = useState(0);

  // File inputs
  const mdUploadInputRef = useRef<HTMLInputElement>(null);
  const imgUploadInputRef = useRef<HTMLInputElement>(null);
  const importDocInputRef = useRef<HTMLInputElement>(null);
  const importConfigRef = useRef<{ format: 'md' | 'opml' | 'txt'; folderId: string | null }>({ format: 'md', folderId: null });
  const imgTargetNodeRef = useRef<string | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const syncConfigRef = useRef<WebDAVConfig | null>(syncConfig);
  syncConfigRef.current = syncConfig;
  const syncBusyRef = useRef(false);
  const syncPendingRef = useRef(false);
  const suppressNextSyncRef = useRef(false);
  const lastConflictToastRef = useRef(0);
  const lastSyncErrorToastRef = useRef(0);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const tocScrollLockUntil = useRef<number>(0);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  // Load WebDAV sync config
  useEffect(() => {
    let alive = true;
    loadSyncConfig()
      .then((cfg) => {
        if (alive) setSyncConfig(cfg);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const applyRemoteState = useCallback((remote: AppState) => {
    suppressNextSyncRef.current = true;
    setDrilledId(null);
    setActiveAttachmentId(null);
    setState(remote);
    setRenderEpoch((e) => e + 1);
  }, []);

  const runSync = useCallback(async () => {
    const cfg = syncConfigRef.current;
    if (!cfg?.autoSync || !cfg.url) return;
    if (syncBusyRef.current) {
      syncPendingRef.current = true;
      return;
    }
    syncBusyRef.current = true;
    try {
      const result = await syncNow(cfg, stateRef.current, 'both');
      if (result.kind === 'pulled' && result.state) {
        applyRemoteState(result.state);
        showToast('已从云端同步最新内容');
      } else if (result.kind === 'conflict') {
        if (Date.now() - lastConflictToastRef.current > 60000) {
          lastConflictToastRef.current = Date.now();
          showToast('云端和本地都有修改，请到「更多 → 云同步」处理冲突');
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (Date.now() - lastSyncErrorToastRef.current > 60000) {
        lastSyncErrorToastRef.current = Date.now();
        showToast(`云同步失败：${msg}`);
      }
    } finally {
      syncBusyRef.current = false;
      if (syncPendingRef.current) {
        syncPendingRef.current = false;
        if (syncConfigRef.current?.autoSync) {
          window.setTimeout(() => {
            void runSyncRef.current();
          }, 1200);
        }
      }
    }
  }, [applyRemoteState, showToast]);
  const runSyncRef = useRef(runSync);
  runSyncRef.current = runSync;

  // Load persisted state from IndexedDB on mount
  useEffect(() => {
    let alive = true;
    loadAppState().then((loaded) => {
      if (!alive) return;
      // Check URL hash deep-link (#doc=...&node=...)
      const hash = window.location.hash.replace(/^#/, '');
      const params = new URLSearchParams(hash);
      const hashDocId = params.get('doc');
      const hashNodeId = params.get('node');
      if (hashDocId && loaded.docs.some((d) => d.id === hashDocId && !d.trashed)) {
        loaded.activeDocId = hashDocId;
      }
      setState(loaded);
      setHydrated(true);
      setRenderEpoch((e) => e + 1);
      if (hashNodeId) {
        setTimeout(() => setDrilledId(hashNodeId), 80);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  // Save state to IndexedDB debounced
  useEffect(() => {
    if (!hydrated) return;
    const t = window.setTimeout(() => {
      saveAppState(state);
    }, 220);
    return () => window.clearTimeout(t);
  }, [state, hydrated]);

  // Push local changes to WebDAV (debounced) when auto sync is enabled
  useEffect(() => {
    if (!hydrated || !syncConfig?.autoSync) return;
    if (suppressNextSyncRef.current) {
      suppressNextSyncRef.current = false;
      return;
    }
    const t = window.setTimeout(() => {
      void runSyncRef.current();
    }, 10000);
    return () => window.clearTimeout(t);
  }, [state, hydrated, syncConfig]);

  // Pull remote changes on start / focus / visibility / periodic poll
  useEffect(() => {
    if (!hydrated || !syncConfig?.autoSync) return;
    const tick = () => {
      if (document.visibilityState === 'visible' && navigator.onLine !== false) {
        void runSyncRef.current();
      }
    };
    const first = window.setTimeout(tick, 1500);
    const interval = window.setInterval(tick, 10000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') tick();
    };
    window.addEventListener('focus', tick);
    window.addEventListener('online', tick);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(interval);
      window.removeEventListener('focus', tick);
      window.removeEventListener('online', tick);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [hydrated, syncConfig]);

  // Apply Display Settings (Theme, Font Family, Font Size, Relaxed Spacing) to DOM
  useEffect(() => {
    const { theme, fontFamily, fontSize, relaxedSpacing } = state.display;
    document.body.classList.toggle('dark-theme', theme === 'dark');

    const root = document.documentElement;
    const fontMap = {
      system: 'var(--font-system)',
      serif: 'var(--font-serif)',
      mono: 'var(--font-mono)',
    };
    const sizeMap = { sm: '14.5px', md: '16px', lg: '17.5px', xl: '19.5px' };
    root.style.setProperty('--app-font', fontMap[fontFamily]);
    root.style.setProperty('--doc-font-size', sizeMap[fontSize]);
    root.style.setProperty('--doc-line-height', relaxedSpacing ? '1.9' : '1.65');
    root.style.setProperty('--node-gap', relaxedSpacing ? '6px' : '3px');
  }, [state.display]);

  const activeDoc = useMemo(() => {
    return (
      state.docs.find((d) => d.id === state.activeDocId && !d.trashed) ||
      state.docs.find((d) => !d.trashed && !d.isDaily) ||
      state.docs[0]
    );
  }, [state.docs, state.activeDocId]);

  useEffect(() => {
    document.title = `${activeDoc?.title || '无标题文档'} · 采荷`;
    setActiveTocNodeId(activeDoc?.nodes[0]?.id || null);
  }, [activeDoc?.id]);

  useEffect(() => {
    document.title = `${activeDoc?.title || '无标题文档'} · 采荷`;
  }, [activeDoc?.title]);

  // Close attachment preview if active doc doesn't have that attachment
  useEffect(() => {
    if (activeAttachmentId && !activeDoc.attachments.some((a) => a.id === activeAttachmentId)) {
      setActiveAttachmentId(null);
    }
  }, [activeAttachmentId, activeDoc.attachments]);

  const dailyDocs = useMemo(() => state.docs.filter((d) => d.isDaily), [state.docs]);
  const drilledPath = useMemo(() => {
    if (!drilledId) return [];
    return getNodePath(activeDoc.nodes, drilledId) || [];
  }, [activeDoc.nodes, drilledId]);

  const allDocImages = useMemo(() => collectAllImages(activeDoc.nodes), [activeDoc.nodes]);
  const lightboxIdx = lightboxImageId
    ? allDocImages.findIndex((it) => it.image.id === lightboxImageId)
    : -1;

  // Helpers to record undo & mutate active document
  const pushUndoSnapshot = useCallback((doc: DocItem) => {
    const stack = undoMapRef.current.get(doc.id) || [];
    stack.push({ title: doc.title, nodes: cloneTree(doc.nodes) });
    if (stack.length > 80) stack.shift();
    undoMapRef.current.set(doc.id, stack);
    redoMapRef.current.set(doc.id, []);
    setHistoryVersion((v) => v + 1);
  }, []);

  const mutateActiveDoc = useCallback(
    (updater: (doc: DocItem) => DocItem, recordUndo = false, bumpEpoch = false) => {
      setState((prev) => {
        const idx = prev.docs.findIndex((d) => d.id === prev.activeDocId);
        if (idx === -1) return prev;
        const curr = prev.docs[idx];
        if (recordUndo) pushUndoSnapshot(curr);
        const updated = updater(curr);
        if (updated === curr) return prev;
        const nextDocs = [...prev.docs];
        nextDocs[idx] = { ...updated, updatedAt: Date.now() };
        return { ...prev, docs: nextDocs };
      });
      if (bumpEpoch) setRenderEpoch((e) => e + 1);
    },
    [pushUndoSnapshot]
  );

  const requestFocus = useCallback((nodeId: string, field: 'text' | 'note' = 'text', offset?: number) => {
    setFocusRequest({ nodeId, field, offset, seq: Date.now() + Math.random() });
  }, []);

  const handleUndo = useCallback(() => {
    const stack = undoMapRef.current.get(activeDoc.id);
    if (!stack || stack.length === 0) return;
    const prevEntry = stack.pop()!;
    const redoStack = redoMapRef.current.get(activeDoc.id) || [];
    redoStack.push({ title: activeDoc.title, nodes: cloneTree(activeDoc.nodes) });
    redoMapRef.current.set(activeDoc.id, redoStack);
    setHistoryVersion((v) => v + 1);
    mutateActiveDoc((d) => ({ ...d, title: prevEntry.title, nodes: prevEntry.nodes }), false, true);
    showToast('已撤销');
  }, [activeDoc, mutateActiveDoc, showToast]);

  const handleRedo = useCallback(() => {
    const redoStack = redoMapRef.current.get(activeDoc.id);
    if (!redoStack || redoStack.length === 0) return;
    const nextEntry = redoStack.pop()!;
    const undoStack = undoMapRef.current.get(activeDoc.id) || [];
    undoStack.push({ title: activeDoc.title, nodes: cloneTree(activeDoc.nodes) });
    undoMapRef.current.set(activeDoc.id, undoStack);
    setHistoryVersion((v) => v + 1);
    mutateActiveDoc((d) => ({ ...d, title: nextEntry.title, nodes: nextEntry.nodes }), false, true);
    showToast('已重做');
  }, [activeDoc, mutateActiveDoc, showToast]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        handleUndo();
        return;
      }
      if ((mod && e.shiftKey && e.key.toLowerCase() === 'z') || (mod && e.key.toLowerCase() === 'y')) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        handleRedo();
        return;
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setModal('search');
        return;
      }
      if (mod && !e.shiftKey && e.key.toLowerCase() === 'k') {
        const sel = window.getSelection();
        if (!sel || sel.isCollapsed) {
          e.preventDefault();
          setModal('search');
        }
        return;
      }
      if (mod && !e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setFindOpen(true);
        return;
      }
      if (mod && e.key === '/') {
        e.preventDefault();
        setModal((m) => (m === 'shortcuts' ? null : 'shortcuts'));
        return;
      }
      if (mod && e.altKey && e.shiftKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setState((s) => ({ ...s, viewMode: s.viewMode === 'outline' ? 'mindmap' : 'outline' }));
        return;
      }
      if (mod && e.altKey && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setModal('present');
        return;
      }
      // Global expand to level 1/2/3 (⌘+⌥+1/2/3)
      if (mod && e.altKey && !e.shiftKey && ['1', '2', '3'].includes(e.key)) {
        e.preventDefault();
        const lvl = Number(e.key) as 1 | 2 | 3;
        mutateActiveDoc((d) => ({ ...d, nodes: expandToLevel(d.nodes, lvl) }));
        showToast(`已展开至第 ${lvl} 级`);
        return;
      }
      // Outliner Zoom: ⌘+ / ⌘- / ⌘0 (MindmapView handles its own zoom)
      if (state.viewMode === 'outline' && mod && !e.altKey && !e.shiftKey) {
        if (e.key === '=' || e.key === '+') {
          e.preventDefault();
          setOutlinerZoom((z) => Math.min(1.6, +(z + 0.1).toFixed(2)));
          return;
        }
        if (e.key === '-') {
          e.preventDefault();
          setOutlinerZoom((z) => Math.max(0.7, +(z - 0.1).toFixed(2)));
          return;
        }
        if (e.key === '0') {
          e.preventDefault();
          setOutlinerZoom(1);
          return;
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRedo, handleUndo, mutateActiveDoc, showToast, state.viewMode]);

  // Split divider drag resizing
  useEffect(() => {
    if (!resizingSplit) return;
    const onMove = (e: PointerEvent) => {
      const box = workspaceRef.current?.getBoundingClientRect();
      if (!box || box.width <= 0) return;
      const rightPx = box.right - e.clientX;
      const pct = Math.max(28, Math.min(68, (rightPx / box.width) * 100));
      setPreviewWidthPct(Math.round(pct));
    };
    const onUp = () => setResizingSplit(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [resizingSplit]);

  // Document-level In-Doc Find Matches
  const findMatches = useMemo(() => {
    const q = findQuery.trim().toLowerCase();
    if (!q) return [];
    const hits: string[] = [];
    const walk = (list: OutlineNode[]) => {
      for (const n of list) {
        if (stripHtml(n.html).toLowerCase().includes(q) || (n.note || '').toLowerCase().includes(q)) {
          hits.push(n.id);
        }
        if (n.children.length) walk(n.children);
      }
    };
    walk(activeDoc.nodes);
    return hits;
  }, [activeDoc.nodes, findQuery]);

  const jumpToNode = useCallback(
    (nodeId: string) => {
      tocScrollLockUntil.current = Date.now() + 700;
      setActiveTocNodeId(nodeId);
      // Auto-expand collapsed ancestors so target row is visible
      mutateActiveDoc((d) => ({ ...d, nodes: expandAncestorsOf(d.nodes, nodeId) }), false, false);
      requestAnimationFrame(() => {
        const el = scrollContainerRef.current?.querySelector(`[data-row-id="${CSS.escape(nodeId)}"]`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
    },
    [mutateActiveDoc]
  );

  // Jump to first match when findQuery changes
  useEffect(() => {
    if (findMatches.length > 0) {
      setFindHitIdx(0);
      jumpToNode(findMatches[0]);
    }
  }, [findMatches, jumpToNode]);

  // Strictly handle Markdown file uploads (.md / .markdown) and open in right split preview!
  const handleMdFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const validFiles: File[] = [];
    const rejected: string[] = [];
    for (const f of Array.from(files)) {
      if (/\.(md|markdown)$/i.test(f.name)) validFiles.push(f);
      else rejected.push(f.name);
    }

    if (rejected.length > 0) {
      showToast(`仅支持上传 .md / .markdown 文件在右侧预览（已忽略：${rejected.join('、')}）`);
    }
    if (validFiles.length === 0) return;

    const created: DocAttachment[] = [];
    for (const f of validFiles) {
      const content = await f.text();
      created.push({
        id: uid('att'),
        name: f.name,
        content,
        size: f.size,
        updatedAt: Date.now(),
        mimeType: 'text/markdown',
      });
    }

    mutateActiveDoc((d) => ({
      ...d,
      attachments: [...d.attachments, ...created],
    }));

    // Automatically switch to outline view & open the newly uploaded MD file on the right!
    setState((s) => ({ ...s, viewMode: 'outline' }));
    setActiveAttachmentId(created[created.length - 1].id);
    showToast(`已上传并打开 ${created[created.length - 1].name}`);
  };

  // Topic image files handler
  const handleAddImagesToNode = useCallback(
    async (nodeId: string, files: File[]) => {
      const images: OutlineImage[] = [];
      for (const f of files) {
        if (!f.type.startsWith('image/')) continue;
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.readAsDataURL(f);
        });
        const dims = await new Promise<{ w: number; h: number }>((resolve) => {
          const im = new Image();
          im.onload = () => resolve({ w: im.naturalWidth, h: im.naturalHeight });
          im.onerror = () => resolve({ w: 0, h: 0 });
          im.src = dataUrl;
        });
        images.push({
          id: uid('img'),
          src: dataUrl,
          name: f.name || `图片_${new Date().toLocaleTimeString()}.png`,
          width: Math.min(320, Math.max(200, dims.w || 280)),
          naturalWidth: dims.w,
          naturalHeight: dims.h,
        });
      }
      if (images.length === 0) return;
      mutateActiveDoc(
        (d) => ({
          ...d,
          nodes: updateNode(d.nodes, nodeId, (n) => ({
            ...n,
            images: [...(n.images || []), ...images],
            updatedAt: Date.now(),
          })),
        }),
        true
      );
      showToast(`已添加 ${images.length} 张图片`);
    },
    [mutateActiveDoc, showToast]
  );

  // Open or create daily note by YYYY-MM-DD
  const openDailyDate = useCallback((dateKey: string) => {
    setDrilledId(null);
    setActiveAttachmentId(null);
    setState((prev) => {
      const existing = prev.docs.find((d) => d.isDaily && d.dailyDate === dateKey);
      if (existing) {
        return { ...prev, activeDocId: existing.id, sidebarFilter: 'daily', viewMode: 'outline' };
      }
      const created = createDailyDoc(dateKey);
      return {
        ...prev,
        docs: [...prev.docs, created],
        activeDocId: created.id,
        sidebarFilter: 'daily',
        viewMode: 'outline',
      };
    });
    setRenderEpoch((e) => e + 1);
  }, []);

  // Outliner editing operations
  const handleEnterSplit = useCallback(
    (nodeId: string, beforeHtml: string, afterHtml: string, atStart: boolean) => {
      const loc = findParentAndIndex(activeDoc.nodes, nodeId);
      if (!loc) return;
      const node = loc.list[loc.index];

      // Empty indented node -> outdent on Enter (natural Mubu behavior)
      if (!stripHtml(beforeHtml) && !stripHtml(afterHtml) && loc.parent && node.children.length === 0) {
        mutateActiveDoc((d) => ({ ...d, nodes: outdentNode(d.nodes, nodeId) }), true, true);
        requestFocus(nodeId, 'text', 0);
        return;
      }

      const fresh = createNode({ html: atStart ? '' : afterHtml });
      mutateActiveDoc(
        (d) => {
          if (atStart) {
            return { ...d, nodes: insertSiblingBefore(d.nodes, nodeId, fresh) };
          }
          let next = updateNode(d.nodes, nodeId, (n) => ({ ...n, html: beforeHtml, updatedAt: Date.now() }));
          // If node has expanded children and caret is at end, create first child (classic Mubu!)
          if (!node.collapsed && node.children.length > 0 && !stripHtml(afterHtml)) {
            next = insertFirstChild(next, nodeId, fresh);
          } else {
            next = insertSiblingAfter(next, nodeId, fresh);
          }
          return { ...d, nodes: next };
        },
        true,
        true
      );
      requestFocus(fresh.id, 'text', 0);
    },
    [activeDoc.nodes, mutateActiveDoc, requestFocus]
  );

  const handlePasteNodes = useCallback(
    (
      nodeId: string,
      pastedNodes: OutlineNode[],
      ctx: { replaceCurrent: boolean; beforeHtml: string; afterHtml: string; atStart: boolean }
    ) => {
      if (pastedNodes.length === 0) return;
      const loc = findParentAndIndex(activeDoc.nodes, nodeId);
      if (!loc) return;
      const current = loc.list[loc.index];
      const cloned = pastedNodes.map((n) => cloneSubtree(n, true));
      const totalCount = cloned.reduce((acc, n) => acc + countSubtreeNodes(n), 0);

      let focusTargetId = getLastNodeInTree(cloned)?.id || cloned[cloned.length - 1].id;
      let focusOffset: number | undefined = undefined;

      mutateActiveDoc(
        (d) => {
          if (ctx.replaceCurrent) {
            return { ...d, nodes: replaceNodeWithNodes(d.nodes, nodeId, cloned) };
          }

          const beforeText = stripHtml(ctx.beforeHtml).trim();
          const afterText = stripHtml(ctx.afterHtml).trim();
          if (!beforeText && !afterText && current.children.length > 0) {
            const [first, ...rest] = cloned;
            let next = updateNode(d.nodes, nodeId, (n) => ({
              ...n,
              html: first.html,
              note: first.note || n.note,
              heading: first.heading || n.heading,
              checked: first.checked !== undefined && first.checked !== null ? first.checked : n.checked,
              icon: first.icon || n.icon,
              images: [...(n.images || []), ...(first.images || [])],
              collapsed: false,
              children: [...first.children, ...n.children],
              updatedAt: Date.now(),
            }));
            if (rest.length > 0) {
              next = insertSiblingsAfter(next, nodeId, rest);
              focusTargetId = getLastNodeInTree(rest)?.id || rest[rest.length - 1].id;
            } else {
              focusTargetId =
                first.children.length > 0 ? getLastNodeInTree(first.children)?.id || nodeId : nodeId;
            }
            return { ...d, nodes: next };
          }

          if (ctx.atStart) {
            return { ...d, nodes: insertSiblingsBefore(d.nodes, nodeId, cloned) };
          }

          let next = updateNode(d.nodes, nodeId, (n) => ({
            ...n,
            html: ctx.beforeHtml,
            updatedAt: Date.now(),
          }));

          const tailNodes = afterText ? [...cloned, createNode({ html: ctx.afterHtml })] : cloned;
          if (afterText) {
            focusTargetId = tailNodes[tailNodes.length - 1].id;
            focusOffset = 0;
          }

          if (!current.collapsed && current.children.length > 0 && !afterText) {
            next = insertFirstChildren(next, nodeId, tailNodes);
          } else {
            next = insertSiblingsAfter(next, nodeId, tailNodes);
          }
          return { ...d, nodes: next };
        },
        true,
        true
      );

      requestFocus(focusTargetId, 'text', focusOffset);
      showToast(`已粘贴 ${totalCount} 条主题（保留层级与格式）`);
    },
    [activeDoc.nodes, mutateActiveDoc, requestFocus, showToast]
  );

  const handleBackspaceAtStart = useCallback(
    (nodeId: string) => {
      const flat = flattenVisible(activeDoc.nodes, drilledId);
      const idx = flat.findIndex((f) => f.node.id === nodeId);
      const curr = flat[idx]?.node;
      if (!curr) return;

      // If node has a checkbox and is empty, first remove checkbox
      if (curr.checked !== null && curr.checked !== undefined && !stripHtml(curr.html)) {
        mutateActiveDoc((d) => ({ ...d, nodes: updateNode(d.nodes, nodeId, (n) => ({ ...n, checked: null })) }), true);
        return;
      }

      // If node has heading and is empty, reset to body
      if (curr.heading && !stripHtml(curr.html)) {
        mutateActiveDoc((d) => ({ ...d, nodes: updateNode(d.nodes, nodeId, (n) => ({ ...n, heading: 0 })) }), true);
        return;
      }

      if (idx <= 0) return;
      const prev = flat[idx - 1].node;
      if (curr.children.length > 0) return; // Don't destroy children accidentally

      const prevLen = stripHtml(prev.html).length;
      mutateActiveDoc(
        (d) => {
          const mergedHtml = prev.html + curr.html;
          const { nodes: without } = removeNode(d.nodes, nodeId);
          return {
            ...d,
            nodes: updateNode(without, prev.id, (n) => ({ ...n, html: mergedHtml, updatedAt: Date.now() })),
          };
        },
        true,
        true
      );
      requestFocus(prev.id, 'text', prevLen);
    },
    [activeDoc.nodes, drilledId, mutateActiveDoc, requestFocus]
  );

  const allCollapsed = useMemo(() => {
    const parents: OutlineNode[] = [];
    const walk = (list: OutlineNode[]) => {
      for (const n of list) {
        if (n.children.length > 0) {
          parents.push(n);
          walk(n.children);
        }
      }
    };
    walk(activeDoc.nodes);
    return parents.length > 0 && parents.every((n) => n.collapsed);
  }, [activeDoc.nodes]);

  const canUndo = (undoMapRef.current.get(activeDoc.id)?.length || 0) > 0;
  const canRedo = (redoMapRef.current.get(activeDoc.id)?.length || 0) > 0;
  const isPreviewOpen = state.viewMode === 'outline' && Boolean(activeAttachmentId);

  return (
    <div className="app-shell">
      <Sidebar
        open={state.sidebarOpen}
        onClose={() => setState((s) => ({ ...s, sidebarOpen: false }))}
        docs={state.docs}
        folders={state.folders}
        activeDocId={activeDoc.id}
        filter={state.sidebarFilter}
        theme={state.display.theme}
        onSelectFilter={(f) => setState((s) => ({ ...s, sidebarFilter: f }))}
        onSelectDoc={(id) => {
          setDrilledId(null);
          setActiveAttachmentId(null);
          setState((s) => ({ ...s, activeDocId: id, sidebarFilter: s.sidebarFilter === 'daily' ? 'all' : s.sidebarFilter }));
          setRenderEpoch((e) => e + 1);
        }}
        onOpenDaily={() => openDailyDate(formatDateKey(new Date()))}
        onNewDoc={(folderId = null) => {
          const fresh: DocItem = {
            id: uid('doc'),
            title: '无标题文档',
            folderId,
            createdAt: Date.now(),
            updatedAt: Date.now(),
            nodes: [createNode({ html: '' })],
            attachments: [],
            snapshots: [],
            mindmapStructure: state.defaultMindmapStructure || DEFAULT_MINDMAP_STRUCTURE,
            mindmapTheme: state.defaultMindmapTheme || 'mogao',
            connections: [],
            summaries: [],
          };
          setDrilledId(null);
          setActiveAttachmentId(null);
          setState((s) => ({
            ...s,
            docs: [fresh, ...s.docs],
            folders: folderId
              ? s.folders.map((f) => (f.id === folderId ? { ...f, collapsed: false } : f))
              : s.folders,
            activeDocId: fresh.id,
            sidebarFilter: 'all',
            viewMode: 'outline',
          }));
          setRenderEpoch((e) => e + 1);
          requestFocus(fresh.nodes[0].id, 'text', 0);
          showToast('已新建文档');
        }}
        onCreateFolder={(parentId = null) => {
          const id = uid('folder');
          setState((s) => ({
            ...s,
            sidebarFilter: 'all',
            folders: [
              ...s.folders.map((f) => (f.id === parentId ? { ...f, collapsed: false } : f)),
              { id, name: '未命名文件夹', parentId, collapsed: false },
            ],
          }));
          showToast('已创建文件夹，可直接输入名称');
          return id;
        }}
        onRenameFolder={(folderId, name) => {
          setState((s) => ({
            ...s,
            folders: s.folders.map((f) => (f.id === folderId ? { ...f, name } : f)),
          }));
        }}
        onDeleteFolder={(folderId) => {
          setState((s) => {
            const target = s.folders.find((f) => f.id === folderId);
            const fallbackParent = target?.parentId || null;
            return {
              ...s,
              folders: s.folders
                .filter((f) => f.id !== folderId)
                .map((f) => (f.parentId === folderId ? { ...f, parentId: fallbackParent } : f)),
              docs: s.docs.map((d) => (d.folderId === folderId ? { ...d, folderId: fallbackParent } : d)),
            };
          });
          showToast('已删除文件夹（内含文档已保留至上级目录）');
        }}
        onToggleFolder={(fid) =>
          setState((s) => ({
            ...s,
            folders: s.folders.map((f) => (f.id === fid ? { ...f, collapsed: !f.collapsed } : f)),
          }))
        }
        onMoveDocToFolder={(docId, folderId) => {
          setState((s) => ({
            ...s,
            docs: s.docs.map((d) => (d.id === docId ? { ...d, folderId, updatedAt: Date.now() } : d)),
            folders: folderId
              ? s.folders.map((f) => (f.id === folderId ? { ...f, collapsed: false } : f))
              : s.folders,
          }));
          const targetName = folderId ? state.folders.find((f) => f.id === folderId)?.name || '文件夹' : '根目录';
          showToast(`已移动到「${targetName}」`);
        }}
        onOpenImportFile={(format, folderId) => {
          importConfigRef.current = { format, folderId };
          if (importDocInputRef.current) {
            importDocInputRef.current.accept =
              format === 'md' ? '.md,.markdown' : format === 'opml' ? '.opml,.xml' : '.txt';
            importDocInputRef.current.click();
          }
        }}
        onOpenTemplateGallery={(folderId) => {
          setTemplateTargetFolderId(folderId);
          setModal('templates');
        }}
        onRenameDoc={(docId, newTitle) =>
          setState((s) => ({
            ...s,
            docs: s.docs.map((d) => (d.id === docId ? { ...d, title: newTitle, updatedAt: Date.now() } : d)),
          }))
        }
        onToggleStar={(docId) =>
          setState((s) => ({
            ...s,
            docs: s.docs.map((d) => (d.id === docId ? { ...d, starred: !d.starred } : d)),
          }))
        }
        onDuplicateDoc={(docId) => {
          const src = state.docs.find((d) => d.id === docId);
          if (!src) return;
          const copy: DocItem = {
            ...src,
            id: uid('doc'),
            title: `${src.title} 副本`,
            createdAt: Date.now(),
            updatedAt: Date.now(),
            nodes: src.nodes.map((n) => cloneSubtree(n, true)),
            attachments: src.attachments.map((a) => ({ ...a, id: uid('att') })),
            snapshots: [],
          };
          setState((s) => ({ ...s, docs: [copy, ...s.docs], activeDocId: copy.id }));
          setRenderEpoch((e) => e + 1);
          showToast('已创建文档副本');
        }}
        onTrashDoc={(docId) => {
          setState((s) => {
            const nextDocs = s.docs.map((d) => (d.id === docId ? { ...d, trashed: true } : d));
            const fallback = nextDocs.find((d) => !d.trashed && !d.isDaily) || nextDocs[0];
            return {
              ...s,
              docs: nextDocs,
              activeDocId: s.activeDocId === docId && fallback ? fallback.id : s.activeDocId,
            };
          });
          showToast('文档已移入回收站');
        }}
        onRestoreDoc={(docId) => {
          setState((s) => ({
            ...s,
            docs: s.docs.map((d) => (d.id === docId ? { ...d, trashed: false } : d)),
          }));
          showToast('已恢复文档');
        }}
        onPermanentDeleteDoc={(docId) => {
          setState((s) => ({ ...s, docs: s.docs.filter((d) => d.id !== docId) }));
          showToast('已彻底删除');
        }}
        onOpenGlobalSearch={() => setModal('search')}
        onToggleTheme={() =>
          setState((s) => ({
            ...s,
            display: { ...s.display, theme: s.display.theme === 'light' ? 'dark' : 'light' },
          }))
        }
      />

      <main className="main-column">
        <TopBar
          doc={activeDoc}
          drilledPath={drilledPath}
          sidebarOpen={state.sidebarOpen}
          viewMode={state.viewMode}
          allCollapsed={allCollapsed}
          canUndo={canUndo}
          canRedo={canRedo}
          display={state.display}
          features={state.features}
          onOpenSidebar={() => setState((s) => ({ ...s, sidebarOpen: true }))}
          onSelectDrill={(id) => setDrilledId(id)}
          onToggleViewMode={() =>
            setState((s) => ({ ...s, viewMode: s.viewMode === 'outline' ? 'mindmap' : 'outline' }))
          }
          onToggleCollapseAll={() =>
            mutateActiveDoc((d) => ({ ...d, nodes: setAllCollapsed(d.nodes, !allCollapsed) }))
          }
          onToggleFind={() => setFindOpen((v) => !v)}
          onOpenShare={() => setModal('share')}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onOpenHistory={() => setModal('history')}
          onUpdateDisplay={(patch: Partial<DisplaySettings>) =>
            setState((s) => ({ ...s, display: { ...s.display, ...patch } }))
          }
          onUpdateFeatures={(patch: Partial<FeatureSwitches>) =>
            setState((s) => ({ ...s, features: { ...s.features, ...patch } }))
          }
          onSaveAsTemplate={() => {
            const tpl: TemplateItem = {
              id: uid('tpl'),
              title: activeDoc.title || '自定义模板',
              categories: ['推荐模板'],
              isCustom: true,
              createdAt: Date.now(),
              nodes: activeDoc.nodes.map((n) => cloneSubtree(n, true)),
            };
            setState((s) => ({ ...s, customTemplates: [tpl, ...s.customTemplates] }));
            showToast(`已将「${tpl.title}」保存到我的模板`);
          }}
          onTriggerUploadMd={() => mdUploadInputRef.current?.click()}
          onOpenExport={() => setModal('export')}
          onOpenSync={() => setModal('webdav')}
          onPrint={() => window.print()}
          onOpenPresent={() => setModal('present')}
          onOpenTutorial={() => setModal('tutorial')}
          onOpenShortcuts={() => setModal((m) => (m === 'shortcuts' ? null : 'shortcuts'))}
          onTrashDoc={() => {
            setState((s) => {
              const nextDocs = s.docs.map((d) => (d.id === activeDoc.id ? { ...d, trashed: true } : d));
              const fallback = nextDocs.find((d) => !d.trashed && !d.isDaily) || nextDocs[0];
              return { ...s, docs: nextDocs, activeDocId: fallback ? fallback.id : s.activeDocId };
            });
            showToast('文档已移入回收站');
          }}
        />

        <div
          ref={workspaceRef}
          className={`workspace-body ${isPreviewOpen ? 'has-preview' : ''}`}
          style={{ position: 'relative' }}
        >
          {/* In-doc Search Bar (⌘F) — works in BOTH Outline and Mindmap! */}
          {findOpen && (
            <div className="find-bar" data-testid="in-doc-find-bar" style={{ zIndex: 42 }}>
              <Search size={14} color="var(--text-muted)" />
              <input
                autoFocus
                value={findQuery}
                placeholder="查找文档内容..."
                onChange={(e) => setFindQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setFindOpen(false);
                    setFindQuery('');
                  }
                  if (e.key === 'Enter' && findMatches.length > 0) {
                    const next = (findHitIdx + (e.shiftKey ? -1 : 1) + findMatches.length) % findMatches.length;
                    setFindHitIdx(next);
                    if (state.viewMode === 'outline') jumpToNode(findMatches[next]);
                  }
                }}
              />
              <span className="find-count">
                {findQuery.trim() ? `${findMatches.length ? findHitIdx + 1 : 0}/${findMatches.length}` : ''}
              </span>
              <button
                type="button"
                className="icon-btn sm"
                disabled={findMatches.length === 0}
                onClick={() => {
                  const prev = (findHitIdx - 1 + findMatches.length) % findMatches.length;
                  setFindHitIdx(prev);
                  if (state.viewMode === 'outline') jumpToNode(findMatches[prev]);
                }}
              >
                <ChevronUp size={14} />
              </button>
              <button
                type="button"
                className="icon-btn sm"
                disabled={findMatches.length === 0}
                onClick={() => {
                  const next = (findHitIdx + 1) % findMatches.length;
                  setFindHitIdx(next);
                  if (state.viewMode === 'outline') jumpToNode(findMatches[next]);
                }}
              >
                <ChevronDown size={14} />
              </button>
              <button
                type="button"
                className="icon-btn sm"
                onClick={() => {
                  setFindOpen(false);
                  setFindQuery('');
                }}
              >
                <X size={14} />
              </button>
            </div>
          )}

          {state.viewMode === 'outline' ? (
            <>
              <div className={`editor-pane ${state.display.paperMode ? '' : 'flat-bg'}`}>
                <OutlineEditor
                  doc={activeDoc}
                  dailyDocs={dailyDocs}
                  drilledId={drilledId}
                  activeAttachmentId={activeAttachmentId}
                  display={state.display}
                  features={state.features}
                  findQuery={findOpen ? findQuery : ''}
                  renderEpoch={renderEpoch}
                  focusRequest={focusRequest}
                  activeTocNodeId={activeTocNodeId}
                  formatBrush={formatBrush}
                  outlinerZoom={outlinerZoom}
                  onActiveTocChange={setActiveTocNodeId}
                  onSetFormatBrush={setFormatBrush}
                  onChangeOutlinerZoom={setOutlinerZoom}
                  onUpdateTitle={(title) => mutateActiveDoc((d) => ({ ...d, title }))}
                  onSelectDrill={(id) => setDrilledId(id)}
                  onOpenAttachment={(attId) =>
                    setActiveAttachmentId((curr) => (curr === attId ? null : attId))
                  }
                  onTriggerUploadMd={() => mdUploadInputRef.current?.click()}
                  onSelectDailyDate={openDailyDate}
                  onExportDay={() => {
                    triggerDownload(`${activeDoc.title}.md`, nodesToMarkdown(activeDoc.nodes, activeDoc.title), 'text/markdown;charset=utf-8');
                    showToast('已导出当日 Markdown');
                  }}
                  onUpdateNodeHtml={(nodeId, html, recordUndo = false) =>
                    mutateActiveDoc(
                      (d) => ({
                        ...d,
                        nodes: updateNode(d.nodes, nodeId, (n) => ({ ...n, html, updatedAt: Date.now() })),
                      }),
                      recordUndo,
                      recordUndo
                    )
                  }
                  onPatchNode={(nodeId, patch, recordUndo = false) =>
                    mutateActiveDoc(
                      (d) => ({
                        ...d,
                        nodes: updateNode(d.nodes, nodeId, (n) => ({ ...n, ...patch, updatedAt: Date.now() })),
                      }),
                      recordUndo,
                      Boolean(patch.html !== undefined)
                    )
                  }
                  onEnterSplit={handleEnterSplit}
                  onPasteNodes={handlePasteNodes}
                  onBackspaceAtStart={handleBackspaceAtStart}
                  onIndent={(nodeId) => {
                    mutateActiveDoc((d) => ({ ...d, nodes: indentNode(d.nodes, nodeId) }), true);
                    requestFocus(nodeId, 'text');
                  }}
                  onOutdent={(nodeId) => {
                    mutateActiveDoc((d) => ({ ...d, nodes: outdentNode(d.nodes, nodeId) }), true);
                    requestFocus(nodeId, 'text');
                  }}
                  onMoveUp={(nodeId) => {
                    mutateActiveDoc((d) => ({ ...d, nodes: moveNodeUp(d.nodes, nodeId) }), true);
                    requestFocus(nodeId, 'text');
                  }}
                  onMoveDown={(nodeId) => {
                    mutateActiveDoc((d) => ({ ...d, nodes: moveNodeDown(d.nodes, nodeId) }), true);
                    requestFocus(nodeId, 'text');
                  }}
                  onMoveDrag={(dragId, targetId, position) => {
                    mutateActiveDoc((d) => ({ ...d, nodes: moveNodeToTarget(d.nodes, dragId, targetId, position) }), true);
                    showToast('已调整主题顺序');
                  }}
                  onDuplicateNode={(nodeId) => {
                    const target = findNode(activeDoc.nodes, nodeId);
                    if (!target) return;
                    const copy = cloneSubtree(target, true);
                    mutateActiveDoc((d) => ({ ...d, nodes: insertSiblingAfter(d.nodes, nodeId, copy) }), true);
                    requestFocus(copy.id, 'text');
                    showToast('已复制主题');
                  }}
                  onDeleteOnlyCurrent={(nodeId) => {
                    mutateActiveDoc((d) => {
                      const next = deleteOnlyCurrentNode(d.nodes, nodeId);
                      return { ...d, nodes: next.length ? next : [createNode({ html: '' })] };
                    }, true, true);
                    showToast('已删除当前主题并保留下级');
                  }}
                  onDeleteNode={(nodeId) => {
                    mutateActiveDoc((d) => {
                      const { nodes: next } = removeNode(d.nodes, nodeId);
                      return { ...d, nodes: next.length ? next : [createNode({ html: '' })] };
                    }, true, true);
                    showToast('已删除主题');
                  }}
                  onToggleSiblingsCollapsed={(nodeId) => {
                    mutateActiveDoc((d) => ({ ...d, nodes: toggleSiblingsCollapsed(d.nodes, nodeId) }));
                  }}
                  onExpandToLevel={(level) => {
                    mutateActiveDoc((d) => ({ ...d, nodes: expandToLevel(d.nodes, level) }));
                    showToast(`已展开至第 ${level} 级`);
                  }}
                  onBatchAction={(ids, action) => {
                    mutateActiveDoc((d) => {
                      let next = d.nodes;
                      if (action === 'delete') {
                        for (const id of ids) next = removeNode(next, id).nodes;
                        if (next.length === 0) next = [createNode({ html: '' })];
                      } else if (action === 'indent') {
                        for (const id of ids) next = indentNode(next, id);
                      } else if (action === 'outdent') {
                        for (const id of [...ids].reverse()) next = outdentNode(next, id);
                      } else if (action === 'todo') {
                        for (const id of ids) {
                          next = updateNode(next, id, (n) => ({
                            ...n,
                            checked: n.checked === null || n.checked === undefined ? false : null,
                          }));
                        }
                      } else if (action === 'highlight') {
                        for (const id of ids) {
                          next = updateNode(next, id, (n) => ({
                            ...n,
                            html: applyWholeNodeFormat(n.html, { type: 'highlight', key: 'yellow' }),
                          }));
                        }
                      }
                      return { ...d, nodes: next };
                    }, true, true);
                    showToast(`已批量处理 ${ids.length} 条主题`);
                  }}
                  onExportBranch={(nodeId) => {
                    const target = findNode(activeDoc.nodes, nodeId);
                    if (!target) return;
                    const name = (stripHtml(target.html) || '分支').slice(0, 24).replace(/[\\/:*?"<>|]/g, '_');
                    triggerDownload(`${name}.md`, nodesToMarkdown([target]), 'text/markdown;charset=utf-8');
                    showToast(`已导出分支「${name}.md」`);
                  }}
                  onCopyNodeLink={(nodeId) => {
                    const url = `${window.location.origin}${window.location.pathname}#doc=${encodeURIComponent(activeDoc.id)}&node=${encodeURIComponent(nodeId)}`;
                    navigator.clipboard?.writeText(url);
                    showToast('已复制主题直达链接');
                  }}
                  onAddImagesToNode={handleAddImagesToNode}
                  onTriggerImagePicker={(nodeId) => {
                    imgTargetNodeRef.current = nodeId;
                    imgUploadInputRef.current?.click();
                  }}
                  onOpenLightbox={(imageId) => setLightboxImageId(imageId)}
                  onRequestFocus={requestFocus}
                  onToast={showToast}
                  scrollContainerRef={scrollContainerRef}
                  tocScrollLockUntil={tocScrollLockUntil}
                />

                {/* Right-edge floating TOC when NOT pinned */}
                {state.features.showToc && !state.tocPinned && (
                  <RightToc
                    nodes={drilledId ? findNode(activeDoc.nodes, drilledId)?.children || [] : activeDoc.nodes}
                    activeNodeId={activeTocNodeId}
                    pinned={false}
                    collapsedIds={tocCollapsedIds}
                    onChangeCollapsedIds={setTocCollapsedIds}
                    onTogglePin={() => setState((s) => ({ ...s, tocPinned: true }))}
                    onJumpToNode={jumpToNode}
                  />
                )}
              </div>

              {/* Docked TOC when pinned (between editor & right preview if preview is open) */}
              {state.features.showToc && state.tocPinned && (
                <RightToc
                  nodes={drilledId ? findNode(activeDoc.nodes, drilledId)?.children || [] : activeDoc.nodes}
                  activeNodeId={activeTocNodeId}
                  pinned={true}
                  collapsedIds={tocCollapsedIds}
                  onChangeCollapsedIds={setTocCollapsedIds}
                  onTogglePin={() => setState((s) => ({ ...s, tocPinned: false }))}
                  onJumpToNode={jumpToNode}
                />
              )}

              {/* Right-Side Split Markdown Viewer (Exact User Screenshot!) */}
              {isPreviewOpen && activeAttachmentId && (
                <>
                  <div
                    className={`split-resizer ${resizingSplit ? 'dragging' : ''}`}
                    title="拖拽调整分栏宽度"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      setResizingSplit(true);
                    }}
                  />
                  <FilePreviewPane
                    attachments={activeDoc.attachments}
                    activeAttachmentId={activeAttachmentId}
                    widthPercent={previewWidthPct}
                    onSelectAttachment={(id) => setActiveAttachmentId(id)}
                    onUploadClick={() => mdUploadInputRef.current?.click()}
                    onUpdateAttachmentContent={(attId, content) =>
                      mutateActiveDoc((d) => ({
                        ...d,
                        attachments: d.attachments.map((a) =>
                          a.id === attId ? { ...a, content, size: new Blob([content]).size, updatedAt: Date.now() } : a
                        ),
                      }))
                    }
                    onDeleteAttachment={(attId) => {
                      const remaining = activeDoc.attachments.filter((a) => a.id !== attId);
                      mutateActiveDoc((d) => ({ ...d, attachments: remaining }));
                      setActiveAttachmentId(remaining[0]?.id || null);
                      showToast('已移除 Markdown 附件');
                    }}
                    onToggleWide={() => setPreviewWidthPct((w) => (w >= 56 ? 45 : 62))}
                    onClose={() => setActiveAttachmentId(null)}
                    onToast={showToast}
                  />
                </>
              )}
            </>
          ) : (
            <MindmapView
              doc={activeDoc}
              drilledId={drilledId}
              findQuery={findOpen ? findQuery : ''}
              structure={resolveMindmapStructure(
                activeDoc.mindmapStructure || state.defaultMindmapStructure,
                activeDoc.mindmapLayout
              )}
              themeId={resolveMindmapTheme(activeDoc.mindmapTheme || state.defaultMindmapTheme).id}
              customBg={activeDoc.mindmapBg || ''}
              historyStructures={state.historyStructures || []}
              historyThemes={state.historyThemes || []}
              formatBrush={formatBrush}
              onChangeStructure={(structure: MindmapStructureConfig) => {
                mutateActiveDoc((d) => ({ ...d, mindmapStructure: structure }));
                setState((s) => {
                  const prev = s.historyStructures || [];
                  const next = [structure, ...prev.filter((x) => !sameStructure(x, structure))].slice(0, 8);
                  return { ...s, historyStructures: next };
                });
              }}
              onChangeTheme={(themeId: MindmapThemeId) => {
                mutateActiveDoc((d) => ({ ...d, mindmapTheme: themeId }));
                setState((s) => {
                  const prev = s.historyThemes || [];
                  const next = [themeId, ...prev.filter((x) => x !== themeId)].slice(0, 8);
                  return { ...s, historyThemes: next };
                });
              }}
              onChangeCustomBg={(bg: string) =>
                mutateActiveDoc((d) => ({ ...d, mindmapBg: bg }))
              }
              onSaveDefaultStructure={() => {
                const curr = resolveMindmapStructure(
                  activeDoc.mindmapStructure || state.defaultMindmapStructure,
                  activeDoc.mindmapLayout
                );
                setState((s) => ({ ...s, defaultMindmapStructure: curr }));
                showToast('已将当前导图结构设为新建文档默认样式');
              }}
              onSaveDefaultTheme={() => {
                const curr = resolveMindmapTheme(activeDoc.mindmapTheme || state.defaultMindmapTheme).id;
                setState((s) => ({ ...s, defaultMindmapTheme: curr }));
                showToast('已将当前导图配色设为新建文档默认样式');
              }}
              onSetFormatBrush={setFormatBrush}
              onUpdateTitle={(title) => mutateActiveDoc((d) => ({ ...d, title }), true)}
              onUpdateNodeHtml={(nodeId, html, recordUndo = true) =>
                mutateActiveDoc(
                  (d) => ({
                    ...d,
                    nodes: updateNode(d.nodes, nodeId, (n) => ({ ...n, html, updatedAt: Date.now() })),
                  }),
                  recordUndo,
                  true
                )
              }
              onPatchNode={(nodeId, patch, recordUndo = false) =>
                mutateActiveDoc(
                  (d) => ({
                    ...d,
                    nodes: updateNode(d.nodes, nodeId, (n) => ({ ...n, ...patch, updatedAt: Date.now() })),
                  }),
                  recordUndo,
                  Boolean(patch.html !== undefined)
                )
              }
              onAddChild={(parentId) => {
                const fresh = createNode({ html: '新分支主题' });
                mutateActiveDoc(
                  (d) => ({
                    ...d,
                    nodes: parentId ? appendChild(d.nodes, parentId, fresh) : [...d.nodes, fresh],
                  }),
                  true,
                  true
                );
                return fresh.id;
              }}
              onAddSibling={(nodeId) => {
                const fresh = createNode({ html: '新同级主题' });
                mutateActiveDoc((d) => ({ ...d, nodes: insertSiblingAfter(d.nodes, nodeId, fresh) }), true, true);
                return fresh.id;
              }}
              onInsertParent={(nodeId) => {
                const freshParent = createNode({ html: '上级主题' });
                mutateActiveDoc(
                  (d) => ({ ...d, nodes: insertParentAbove(d.nodes, nodeId, freshParent) }),
                  true,
                  true
                );
                return freshParent.id;
              }}
              onDuplicateNode={(nodeId) => {
                const target = findNode(activeDoc.nodes, nodeId);
                if (!target) return null;
                const copy = cloneSubtree(target, true);
                mutateActiveDoc((d) => ({ ...d, nodes: insertSiblingAfter(d.nodes, nodeId, copy) }), true, true);
                showToast('已创建副本');
                return copy.id;
              }}
              onPasteSubtree={(targetParentId, subtree) => {
                const fresh = cloneSubtree(subtree, true);
                mutateActiveDoc(
                  (d) => ({
                    ...d,
                    nodes: targetParentId ? appendChild(d.nodes, targetParentId, fresh) : [...d.nodes, fresh],
                  }),
                  true,
                  true
                );
                return fresh.id;
              }}
              onPasteNodes={(targetParentId, pastedNodes) => {
                if (pastedNodes.length === 0) return null;
                const cloned = pastedNodes.map((n) => cloneSubtree(n, true));
                const totalCount = cloned.reduce((acc, n) => acc + countSubtreeNodes(n), 0);
                mutateActiveDoc(
                  (d) => ({
                    ...d,
                    nodes: targetParentId
                      ? appendChildren(d.nodes, targetParentId, cloned)
                      : [...d.nodes, ...cloned],
                  }),
                  true,
                  true
                );
                showToast(`已粘贴 ${totalCount} 条主题（保留层级与格式）`);
                return cloned[cloned.length - 1].id;
              }}
              onDeleteOnlyCurrent={(nodeId) => {
                mutateActiveDoc((d) => {
                  const next = deleteOnlyCurrentNode(d.nodes, nodeId);
                  return { ...d, nodes: next.length ? next : [createNode({ html: '' })] };
                }, true, true);
                showToast('已仅删除当前主题');
              }}
              onDeleteNode={(nodeId) => {
                mutateActiveDoc((d) => {
                  const { nodes: next } = removeNode(d.nodes, nodeId);
                  return { ...d, nodes: next.length ? next : [createNode({ html: '' })] };
                }, true, true);
              }}
              onToggleSiblingsCollapsed={(nodeId) => {
                mutateActiveDoc((d) => ({ ...d, nodes: toggleSiblingsCollapsed(d.nodes, nodeId) }));
              }}
              onDrillInto={(nodeId) => setDrilledId(nodeId)}
              onReparentNode={(dragId, targetParentId) => {
                mutateActiveDoc(
                  (d) => ({ ...d, nodes: moveNodeToTarget(d.nodes, dragId, targetParentId, 'child') }),
                  true,
                  true
                );
                showToast('已调整节点归属');
              }}
              onUpdateConnections={(connections: MindmapConnection[]) =>
                mutateActiveDoc((d) => ({ ...d, connections }), true)
              }
              onUpdateSummaries={(summaries: MindmapSummary[]) =>
                mutateActiveDoc((d) => ({ ...d, summaries }), true)
              }
              onTriggerImagePicker={(nodeId) => {
                imgTargetNodeRef.current = nodeId;
                imgUploadInputRef.current?.click();
              }}
              onOpenLightbox={(imageId) => setLightboxImageId(imageId)}
              onToast={showToast}
            />
          )}
        </div>
      </main>

      {/* Hidden File Inputs: Strict .md attachment upload & Image upload */}
      <input
        ref={mdUploadInputRef}
        type="file"
        accept=".md,.markdown"
        multiple
        hidden
        data-testid="md-upload-input"
        onChange={(e) => {
          handleMdFileUpload(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={imgUploadInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple
        hidden
        data-testid="image-upload-input"
        onChange={(e) => {
          const targetId = imgTargetNodeRef.current;
          if (targetId && e.target.files?.length) {
            handleAddImagesToNode(targetId, Array.from(e.target.files));
          }
          e.target.value = '';
        }}
      />
      <input
        ref={importDocInputRef}
        type="file"
        accept=".md,.markdown,.opml,.xml,.txt"
        hidden
        data-testid="import-doc-input"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          const text = await file.text();
          const { format, folderId } = importConfigRef.current;
          const lower = file.name.toLowerCase();
          const parsed =
            format === 'opml' || lower.endsWith('.opml') || lower.endsWith('.xml')
              ? opmlToNodes(text)
              : format === 'txt' || lower.endsWith('.txt')
                ? plainTextToNodes(text, file.name.replace(/\.txt$/i, ''))
                : markdownToNodes(text);
          const fresh: DocItem = {
            id: uid('doc'),
            title: parsed.title || file.name.replace(/\.(md|markdown|opml|xml|txt)$/i, ''),
            folderId,
            createdAt: Date.now(),
            updatedAt: Date.now(),
            nodes: parsed.nodes,
            attachments: [],
            snapshots: [],
            mindmapLayout: 'balanced',
            mindmapTheme: 'classic',
          };
          setDrilledId(null);
          setActiveAttachmentId(null);
          setState((s) => ({
            ...s,
            docs: [fresh, ...s.docs],
            folders: folderId
              ? s.folders.map((f) => (f.id === folderId ? { ...f, collapsed: false } : f))
              : s.folders,
            activeDocId: fresh.id,
            sidebarFilter: 'all',
            viewMode: 'outline',
          }));
          setRenderEpoch((ep) => ep + 1);
          showToast(`已导入「${fresh.title}」`);
        }}
      />

      {/* Image Lightbox */}
      {lightboxIdx >= 0 && (
        <ImageLightbox
          items={allDocImages}
          index={lightboxIdx}
          onChangeIndex={(nextIdx) => setLightboxImageId(allDocImages[nextIdx]?.image.id || null)}
          onClose={() => setLightboxImageId(null)}
        />
      )}

      {/* Modals & Drawers */}
      {modal === 'tutorial' && <TutorialModal onClose={() => setModal(null)} />}
      {modal === 'shortcuts' && <ShortcutsDrawer onClose={() => setModal(null)} />}
      {modal === 'share' && (
        <ShareModal doc={activeDoc} onClose={() => setModal(null)} onToast={showToast} />
      )}
      {modal === 'history' && (
        <HistoryDrawer
          doc={activeDoc}
          onSaveSnapshot={() => {
            const snap: DocSnapshot = {
              id: uid('snap'),
              createdAt: Date.now(),
              label: `手动快照 #${activeDoc.snapshots.length + 1}`,
              title: activeDoc.title,
              nodes: cloneTree(activeDoc.nodes),
            };
            mutateActiveDoc((d) => ({ ...d, snapshots: [snap, ...d.snapshots] }));
            showToast('已保存当前版本快照');
          }}
          onRestoreSnapshot={(snap) => {
            mutateActiveDoc(
              (d) => ({ ...d, title: snap.title, nodes: cloneTree(snap.nodes) }),
              true,
              true
            );
            showToast(`已恢复到「${snap.label}」`);
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'webdav' && (
        <WebDAVModal
          getState={() => stateRef.current}
          onApplyRemote={applyRemoteState}
          onConfigChange={(cfg) => setSyncConfig(cfg)}
          onClose={() => setModal(null)}
          onToast={showToast}
        />
      )}
      {modal === 'export' && (
        <ExportImportModal
          doc={activeDoc}
          onImportMarkdownAsDoc={(filename, content) => {
            const parsed = markdownToNodes(content);
            const fresh: DocItem = {
              id: uid('doc'),
              title: parsed.title || filename.replace(/\.(md|markdown)$/i, ''),
              folderId: null,
              createdAt: Date.now(),
              updatedAt: Date.now(),
              nodes: parsed.nodes,
              attachments: [],
              snapshots: [],
              mindmapLayout: 'balanced',
              mindmapTheme: 'classic',
            };
            setDrilledId(null);
            setActiveAttachmentId(null);
            setState((s) => ({ ...s, docs: [fresh, ...s.docs], activeDocId: fresh.id, viewMode: 'outline' }));
            setRenderEpoch((e) => e + 1);
            showToast(`已导入「${fresh.title}」`);
          }}
          onClose={() => setModal(null)}
          onToast={showToast}
        />
      )}
      {modal === 'search' && (
        <GlobalSearchModal
          docs={state.docs}
          onSelectResult={(docId, nodeId, attId) => {
            setModal(null);
            setDrilledId(null);
            setState((s) => ({ ...s, activeDocId: docId, viewMode: 'outline' }));
            setRenderEpoch((e) => e + 1);
            if (attId) {
              setActiveAttachmentId(attId);
            } else if (nodeId) {
              setTimeout(() => jumpToNode(nodeId), 80);
            }
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'present' && <PresentationOverlay doc={activeDoc} onClose={() => setModal(null)} />}
      {modal === 'templates' && (
        <TemplateGalleryModal
          customTemplates={state.customTemplates}
          targetFolderName={
            templateTargetFolderId
              ? state.folders.find((f) => f.id === templateTargetFolderId)?.name || null
              : null
          }
          onUseTemplate={(tpl) => {
            const fresh: DocItem = {
              id: uid('doc'),
              title: tpl.title,
              folderId: templateTargetFolderId,
              createdAt: Date.now(),
              updatedAt: Date.now(),
              nodes: tpl.nodes.map((n) => cloneSubtree(n, true)),
              attachments: [],
              snapshots: [],
              mindmapLayout: 'balanced',
              mindmapTheme: 'classic',
            };
            setDrilledId(null);
            setActiveAttachmentId(null);
            setModal(null);
            setState((s) => ({
              ...s,
              docs: [fresh, ...s.docs],
              folders: templateTargetFolderId
                ? s.folders.map((f) => (f.id === templateTargetFolderId ? { ...f, collapsed: false } : f))
                : s.folders,
              activeDocId: fresh.id,
              sidebarFilter: 'all',
              viewMode: 'outline',
            }));
            setRenderEpoch((ep) => ep + 1);
            showToast(`已从模板创建「${tpl.title}」`);
          }}
          onDeleteCustomTemplate={(tplId) => {
            setState((s) => ({
              ...s,
              customTemplates: s.customTemplates.filter((t) => t.id !== tplId),
            }));
            showToast('已删除个人模板');
          }}
          onSaveCurrentAsTemplate={() => {
            const tpl: TemplateItem = {
              id: uid('tpl'),
              title: activeDoc.title || '自定义模板',
              categories: ['推荐模板'],
              isCustom: true,
              createdAt: Date.now(),
              nodes: activeDoc.nodes.map((n) => cloneSubtree(n, true)),
            };
            setState((s) => ({ ...s, customTemplates: [tpl, ...s.customTemplates] }));
            showToast(`已将「${tpl.title}」保存到我的模板`);
          }}
          onClose={() => setModal(null)}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className="toast-pill" role="status" data-testid="toast-pill">
          {toast}
        </div>
      )}
    </div>
  );
};
