import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Search, X } from 'lucide-react';
import type { AppState, DocItem, FormatBrush, OutlineNode } from './types';
import { createSeedState } from './data/seed';
import { resolveMindmapStructure, resolveMindmapTheme } from './data/mindmapPresets';
import { saveAppState } from './storage';
import { collectAllImages, findNode, getNodePath, setAllCollapsed } from './utils/tree';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { OutlineEditor } from './components/OutlineEditor';
import { RightToc } from './components/RightToc';
import { FilePreviewPane } from './components/FilePreviewPane';
import { MindmapView } from './components/MindmapView';
import { ImageLightbox } from './components/ImageLightbox';
import { TemplateGalleryModal } from './components/TemplateGalleryModal';
import { WebDAVModal } from './components/WebDAVModal';
import { useWebDAVSync } from './sync/useWebDAVSync';
import {
  ExportImportModal,
  GlobalSearchModal,
  PresentationOverlay,
  ShortcutsDrawer,
  TutorialModal,
} from './components/Modals';
import { useAppHydration, useDebouncedSave } from './features/app/useAppHydration';
import { useDisplaySettings } from './features/app/useDisplaySettings';
import { useGlobalShortcuts } from './features/app/useGlobalShortcuts';
import { useUndoHistory } from './features/app/useUndoHistory';
import type { ModalKind } from './features/app/modalKind';
import { useDocActions } from './features/docs/useDocActions';
import { useAttachmentActions } from './features/docs/useAttachmentActions';
import { useInDocFind } from './features/outline/useInDocFind';
import { useOutlineActions } from './features/outline/useOutlineActions';
import { useMindmapActions } from './features/mindmap/useMindmapActions';

export const App: React.FC = () => {
  const [state, setState] = useState<AppState>(() => createSeedState());
  const [hydrated, setHydrated] = useState(false);

  // Per-doc UI ephemeral state
  const [drilledId, setDrilledId] = useState<string | null>(null);
  const [activeAttachmentId, setActiveAttachmentId] = useState<string | null>(null);
  const [previewWidthPct, setPreviewWidthPct] = useState<number>(46);
  const [resizingSplit, setResizingSplit] = useState(false);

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
  const [modal, setModal] = useState<ModalKind | null>(null);
  const [templateTargetFolderId, setTemplateTargetFolderId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const workspaceRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  const resetDocView = useCallback(() => {
    setDrilledId(null);
    setActiveAttachmentId(null);
  }, []);

  const activeDoc = useMemo(() => {
    return (
      state.docs.find((d) => d.id === state.activeDocId && !d.trashed) ||
      state.docs.find((d) => !d.trashed) ||
      state.docs[0]
    );
  }, [state.docs, state.activeDocId]);

  const onHydratedState = useCallback((loaded: AppState, hashNodeId: string | null) => {
    setState(loaded);
    setRenderEpoch((e) => e + 1);
    if (hashNodeId) {
      setTimeout(() => setDrilledId(hashNodeId), 80);
    }
  }, []);
  const hydratedFromDb = useAppHydration(onHydratedState);
  useEffect(() => {
    if (hydratedFromDb) setHydrated(true);
  }, [hydratedFromDb]);
  useDebouncedSave(state, hydrated);

  useDisplaySettings(state.display);

  useEffect(() => {
    document.title = '采荷笔记 · 大纲即脑图（思维导图）';
    setActiveTocNodeId(activeDoc?.nodes[0]?.id || null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDoc?.id]);

  // Close attachment preview if active doc doesn't have that attachment
  useEffect(() => {
    if (activeAttachmentId && !activeDoc.attachments.some((a) => a.id === activeAttachmentId)) {
      setActiveAttachmentId(null);
    }
  }, [activeAttachmentId, activeDoc.attachments]);

  const drilledPath = useMemo(() => {
    if (!drilledId) return [];
    return getNodePath(activeDoc.nodes, drilledId) || [];
  }, [activeDoc.nodes, drilledId]);

  const allDocImages = useMemo(() => collectAllImages(activeDoc.nodes), [activeDoc.nodes]);
  const lightboxIdx = lightboxImageId
    ? allDocImages.findIndex((it) => it.image.id === lightboxImageId)
    : -1;

  const { pushUndoSnapshot, takeUndo, takeRedo, canUndo, canRedo } = useUndoHistory(activeDoc);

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

  const handleUndo = useCallback(() => {
    const prev = takeUndo();
    if (!prev) return;
    mutateActiveDoc((d) => ({ ...d, title: prev.title, nodes: prev.nodes }), false, true);
    showToast('已撤销');
  }, [mutateActiveDoc, showToast, takeUndo]);

  const handleRedo = useCallback(() => {
    const next = takeRedo();
    if (!next) return;
    mutateActiveDoc((d) => ({ ...d, title: next.title, nodes: next.nodes }), false, true);
    showToast('已重做');
  }, [mutateActiveDoc, showToast, takeRedo]);

  const requestFocus = useCallback((nodeId: string, field: 'text' | 'note' = 'text', offset?: number) => {
    setFocusRequest({ nodeId, field, offset, seq: Date.now() + Math.random() });
  }, []);

  const applyStateFromSync = useCallback((remote: AppState) => {
    setDrilledId(null);
    setActiveAttachmentId(null);
    setState(remote);
    void saveAppState(remote);
    setRenderEpoch((e) => e + 1);
  }, []);

  const { setSyncConfig, applyRemoteState } = useWebDAVSync({
    hydrated,
    state,
    onToast: showToast,
    applyState: applyStateFromSync,
  });

  const {
    findOpen,
    setFindOpen,
    findQuery,
    setFindQuery,
    findHitIdx,
    setFindHitIdx,
    findMatches,
    jumpToNode,
    tocScrollLockUntil,
  } = useInDocFind({ activeDoc, mutateActiveDoc, scrollContainerRef, setActiveTocNodeId });

  useGlobalShortcuts({
    viewMode: state.viewMode,
    handleUndo,
    handleRedo,
    mutateActiveDoc,
    showToast,
    setModal,
    setFindOpen,
    setViewMode: setState,
    setOutlinerZoom,
  });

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

  const outlineActions = useOutlineActions({
    activeDoc,
    drilledId,
    mutateActiveDoc,
    requestFocus,
    showToast,
  });

  const mindmapActions = useMindmapActions({
    activeDoc,
    state,
    mutateActiveDoc,
    setState,
    showToast,
  });

  const docActions = useDocActions({
    state,
    setState,
    activeDoc,
    resetDocView,
    setRenderEpoch,
    requestFocus,
    showToast,
    templateTargetFolderId,
    setTemplateTargetFolderId,
    setModal,
  });

  const attachmentActions = useAttachmentActions({
    activeDoc,
    mutateActiveDoc,
    setState,
    setActiveAttachmentId,
    resetDocView,
    setRenderEpoch,
    showToast,
  });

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
        allDocsLabel={state.allDocsLabel || '全部文档'}
        theme={state.display.theme}
        onSelectFilter={docActions.onSelectFilter}
        onSelectDoc={docActions.onSelectDoc}
        onNewDoc={docActions.onNewDoc}
        onCreateFolder={docActions.onCreateFolder}
        onRenameFolder={docActions.onRenameFolder}
        onRenameAllDocs={docActions.onRenameAllDocs}
        onDeleteFolder={docActions.onDeleteFolder}
        onToggleFolder={docActions.onToggleFolder}
        onMoveDocToFolder={docActions.onMoveDocToFolder}
        onRenameDoc={docActions.onRenameDoc}
        onDuplicateDoc={docActions.onDuplicateDoc}
        onTrashDoc={docActions.onTrashDoc}
        onRestoreDoc={docActions.onRestoreDoc}
        onPermanentDeleteDoc={docActions.onPermanentDeleteDoc}
        onOpenImportFile={attachmentActions.openImportFile}
        onOpenTemplateGallery={docActions.onOpenTemplateGallery}
        onOpenGlobalSearch={() => setModal('search')}
        onSetTheme={docActions.onSetTheme}
      />

      <main className="main-column" onContextMenu={(e) => e.preventDefault()}>
        <TopBar
          doc={activeDoc}
          rootLabel={state.allDocsLabel || '全部文档'}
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
          onToggleViewMode={docActions.onToggleViewMode}
          onToggleCollapseAll={() =>
            mutateActiveDoc((d) => ({ ...d, nodes: setAllCollapsed(d.nodes, !allCollapsed) }))
          }
          onToggleFind={() => setFindOpen((v) => !v)}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onUpdateDisplay={docActions.onUpdateDisplay}
          onUpdateFeatures={docActions.onUpdateFeatures}
          onSaveAsTemplate={docActions.onSaveCurrentAsTemplate}
          onTriggerUploadMd={attachmentActions.triggerUploadMd}
          onOpenExport={() => setModal('export')}
          onOpenSync={() => setModal('webdav')}
          onPrint={() => window.print()}
          onOpenPresent={() => setModal('present')}
          onOpenTutorial={() => setModal('tutorial')}
          onOpenShortcuts={() => setModal((m) => (m === 'shortcuts' ? null : 'shortcuts'))}
          onTrashDoc={docActions.onTrashActiveDoc}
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
                  onUpdateTitle={outlineActions.onUpdateTitle}
                  onSelectDrill={(id) => setDrilledId(id)}
                  onOpenAttachment={(attId) =>
                    setActiveAttachmentId((curr) => (curr === attId ? null : attId))
                  }
                  onTriggerUploadMd={attachmentActions.triggerUploadMd}
                  onUpdateNodeHtml={outlineActions.onUpdateNodeHtml}
                  onPatchNode={outlineActions.onPatchNode}
                  onEnterSplit={outlineActions.onEnterSplit}
                  onPasteNodes={outlineActions.onPasteNodes}
                  onBackspaceAtStart={outlineActions.onBackspaceAtStart}
                  onIndent={outlineActions.onIndent}
                  onOutdent={outlineActions.onOutdent}
                  onMoveUp={outlineActions.onMoveUp}
                  onMoveDown={outlineActions.onMoveDown}
                  onMoveDrag={outlineActions.onMoveDrag}
                  onDuplicateNode={outlineActions.onDuplicateNode}
                  onDeleteOnlyCurrent={outlineActions.onDeleteOnlyCurrent}
                  onDeleteNode={outlineActions.onDeleteNode}
                  onToggleSiblingsCollapsed={outlineActions.onToggleSiblingsCollapsed}
                  onExpandToLevel={outlineActions.onExpandToLevel}
                  onBatchAction={outlineActions.onBatchAction}
                  onExportBranch={outlineActions.onExportBranch}
                  onCopyNodeLink={outlineActions.onCopyNodeLink}
                  onAddImagesToNode={attachmentActions.handleAddImagesToNode}
                  onTriggerImagePicker={attachmentActions.onTriggerImagePicker}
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

              {/* Right-Side Split Markdown Viewer */}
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
                    onUploadClick={attachmentActions.triggerUploadMd}
                    onUpdateAttachmentContent={attachmentActions.onUpdateAttachmentContent}
                    onDeleteAttachment={attachmentActions.onDeleteAttachment}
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
              onChangeStructure={mindmapActions.onChangeStructure}
              onChangeTheme={mindmapActions.onChangeTheme}
              onChangeCustomBg={mindmapActions.onChangeCustomBg}
              onSaveDefaultStructure={mindmapActions.onSaveDefaultStructure}
              onSaveDefaultTheme={mindmapActions.onSaveDefaultTheme}
              onSetFormatBrush={setFormatBrush}
              onUpdateTitle={mindmapActions.onUpdateTitle}
              onUpdateNodeHtml={mindmapActions.onUpdateNodeHtml}
              onPatchNode={mindmapActions.onPatchNode}
              onAddChild={mindmapActions.onAddChild}
              onAddSibling={mindmapActions.onAddSibling}
              onInsertParent={mindmapActions.onInsertParent}
              onDuplicateNode={mindmapActions.onDuplicateNode}
              onPasteSubtree={mindmapActions.onPasteSubtree}
              onPasteNodes={mindmapActions.onPasteNodes}
              onDeleteOnlyCurrent={mindmapActions.onDeleteOnlyCurrent}
              onDeleteNode={mindmapActions.onDeleteNode}
              onToggleSiblingsCollapsed={mindmapActions.onToggleSiblingsCollapsed}
              onDrillInto={(nodeId) => setDrilledId(nodeId)}
              onReparentNode={mindmapActions.onReparentNode}
              onUpdateConnections={mindmapActions.onUpdateConnections}
              onUpdateSummaries={mindmapActions.onUpdateSummaries}
              onTriggerImagePicker={attachmentActions.onTriggerImagePicker}
              onOpenLightbox={(imageId) => setLightboxImageId(imageId)}
              onToast={showToast}
            />
          )}
        </div>
      </main>

      {/* Hidden File Inputs: Strict .md attachment upload & Image upload */}
      <input
        ref={attachmentActions.mdUploadInputRef}
        type="file"
        accept=".md,.markdown"
        multiple
        hidden
        data-testid="md-upload-input"
        onChange={(e) => {
          attachmentActions.handleMdFileUpload(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={attachmentActions.imgUploadInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple
        hidden
        data-testid="image-upload-input"
        onChange={(e) => {
          const targetId = attachmentActions.imgTargetNodeRef.current;
          if (targetId && e.target.files?.length) {
            attachmentActions.handleAddImagesToNode(targetId, Array.from(e.target.files));
          }
          e.target.value = '';
        }}
      />
      <input
        ref={attachmentActions.importDocInputRef}
        type="file"
        accept=".md,.markdown,.opml,.xml,.txt"
        hidden
        data-testid="import-doc-input"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          await attachmentActions.handleImportFile(file);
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
          onImportMarkdownAsDoc={attachmentActions.onImportMarkdownAsDoc}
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
          onUseTemplate={docActions.onUseTemplate}
          onDeleteCustomTemplate={docActions.onDeleteCustomTemplate}
          onSaveCurrentAsTemplate={docActions.onSaveCurrentAsTemplate}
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
