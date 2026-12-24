import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileText,
  Folder,
  FolderOpen,
  Monitor,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  Plus,
  RotateCcw,
  Search,
  Sun,
  Trash2,
} from 'lucide-react';
import type { DocItem, FolderItem, SidebarFilter } from '../types';
import { useSidebarMenus } from '../features/sidebar/useSidebarMenus';
import { useSidebarDrag } from '../features/sidebar/useSidebarDrag';
import { childFolders, docsInFolder, partitionSidebarDocs } from '../features/sidebar/sidebarModel';
import { SidebarMenus } from './SidebarMenus';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  docs: DocItem[];
  folders: FolderItem[];
  activeDocId: string;
  filter: SidebarFilter;
  allDocsLabel: string;
  theme: 'system' | 'light' | 'dark';
  onSelectFilter: (f: SidebarFilter) => void;
  onSelectDoc: (id: string) => void;
  onNewDoc: (folderId?: string | null) => void;
  onCreateFolder: (parentId?: string | null) => string; // returns newly created folder ID for inline rename!
  onRenameFolder: (folderId: string, name: string) => void;
  onRenameAllDocs: (name: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onToggleFolder: (folderId: string) => void;
  onMoveDocToFolder: (docId: string, folderId: string | null) => void;
  onRenameDoc: (docId: string, newTitle: string) => void;
  onDuplicateDoc: (docId: string) => void;
  onTrashDoc: (docId: string) => void;
  onRestoreDoc: (docId: string) => void;
  onPermanentDeleteDoc: (docId: string) => void;
  onOpenImportFile: (format: 'md' | 'opml' | 'txt', folderId: string | null) => void;
  onOpenTemplateGallery: (folderId: string | null) => void;
  onOpenGlobalSearch: () => void;
  onSetTheme: (theme: 'system' | 'light' | 'dark') => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  open,
  onClose,
  docs,
  folders,
  activeDocId,
  filter,
  allDocsLabel,
  theme,
  onSelectFilter,
  onSelectDoc,
  onNewDoc,
  onCreateFolder,
  onRenameFolder,
  onRenameAllDocs,
  onDeleteFolder,
  onToggleFolder,
  onMoveDocToFolder,
  onRenameDoc,
  onDuplicateDoc,
  onTrashDoc,
  onRestoreDoc,
  onPermanentDeleteDoc,
  onOpenImportFile,
  onOpenTemplateGallery,
  onOpenGlobalSearch,
  onSetTheme,
}) => {
  const [allExpanded, setAllExpanded] = useState(true);

  const menus = useSidebarMenus({
    allDocsLabel,
    docs,
    folders,
    onSelectFilter,
    onCreateFolder,
    onRenameDoc,
    onRenameFolder,
    onRenameAllDocs,
    onExpandAll: () => setAllExpanded(true),
  });
  const {
    renamingAllDocs,
    allDocsVal,
    createMenu,
    themeMenu,
    menuDoc,
    menuFolder,
    renamingDocId,
    renameDocVal,
    renamingFolderId,
    renameFolderVal,
    setAllDocsVal,
    setRenamingAllDocs,
    setRenameDocVal,
    setRenamingDocId,
    setRenameFolderVal,
    setRenamingFolderId,
    openCreateDropdown,
    commitDocRename,
    commitFolderRename,
    openAllDocsMenu,
    openDocMenu,
    openFolderMenu,
    toggleThemeMenu,
    commitAllDocsRename,
  } = menus;

  const drag = useSidebarDrag(onMoveDocToFolder);
  const {
    draggingDocId,
    dropFolderTarget,
    startDocDrag,
    endDocDrag,
    dragOverFolder,
    dropOnFolder,
    setDropFolderTarget,
  } = drag;

  const { activeDocs: activeRegularDocs, trashedDocs, rootDocs } = partitionSidebarDocs(docs);

  const renderDocRow = (doc: DocItem, depth = 0) => {
    const isActive = doc.id === activeDocId && filter !== 'trash';
    const isRenaming = renamingDocId === doc.id;
    return (
      <div
        key={doc.id}
        className={`sidebar-item ${isActive ? 'active' : ''} ${menuDoc?.id === doc.id ? 'menu-open' : ''}`}
        style={{ paddingLeft: 24 + depth * 16 }}
        data-testid="sidebar-doc-row"
        data-doc-id={doc.id}
        role="button"
        tabIndex={0}
        draggable={!isRenaming}
        onDragStart={(e) => {
          startDocDrag(doc.id);
          e.dataTransfer.effectAllowed = 'move';
        }}
        onDragEnd={endDocDrag}
        onClick={() => !isRenaming && onSelectDoc(doc.id)}
        onContextMenu={(e) => {
          if (isRenaming) return;
          e.preventDefault();
          e.stopPropagation();
          openDocMenu(doc.id, e.clientX, e.clientY);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !isRenaming) onSelectDoc(doc.id);
        }}
      >
        <FileText size={15} strokeWidth={1.65} style={{ flexShrink: 0, opacity: 0.72 }} />
        {isRenaming ? (
          <input
            autoFocus
            data-testid="sidebar-doc-rename-input"
            value={renameDocVal}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => setRenameDocVal(e.target.value)}
            onBlur={() => commitDocRename(doc.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitDocRename(doc.id);
              if (e.key === 'Escape') setRenamingDocId(null);
            }}
            onClick={(e) => e.stopPropagation()}
            className="sidebar-inline-input"
          />
        ) : (
          <span className="item-label" title={doc.title || '无标题文档'}>
            {doc.title || '无标题文档'}
          </span>
        )}
        {!isRenaming && (
          <span className="item-actions">
            <button
              type="button"
              className="icon-btn sm"
              aria-label={`更多操作 ${doc.title}`}
              onClick={(e) => {
                e.stopPropagation();
                const r = e.currentTarget.getBoundingClientRect();
                openDocMenu(doc.id, r.right + 4, r.top);
              }}
            >
              <MoreHorizontal size={14} />
            </button>
          </span>
        )}
      </div>
    );
  };

  const renderFolderTree = (parentId: string | null, depth = 0): React.ReactNode => {
    return childFolders(folders, parentId).map((folder) => {
      const folderDocs = docsInFolder(activeRegularDocs, folder.id);
      const subFolders = childFolders(folders, folder.id);
      const isRenaming = renamingFolderId === folder.id;
      const isDropOver = dropFolderTarget === folder.id;
      const isEmpty = folderDocs.length === 0 && subFolders.length === 0;

      return (
        <div key={folder.id} data-testid="sidebar-folder-branch" data-folder-id={folder.id}>
          <div
            className={`sidebar-item ${menuFolder?.id === folder.id || createMenu?.folderId === folder.id ? 'menu-open' : ''} ${isDropOver ? 'folder-drop-over' : ''}`}
            style={{ paddingLeft: 14 + depth * 16 }}
            data-testid="sidebar-folder-row"
            role="button"
            tabIndex={0}
            onClick={() => !isRenaming && onToggleFolder(folder.id)}
            onContextMenu={(e) => {
              if (isRenaming) return;
              e.preventDefault();
              e.stopPropagation();
              openFolderMenu(folder.id, e.clientX, e.clientY);
            }}
            onDragOver={(e) => {
              if (!draggingDocId) return;
              e.preventDefault();
              dragOverFolder(folder.id);
            }}
            onDragLeave={() => {
              if (dropFolderTarget === folder.id) setDropFolderTarget(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              dropOnFolder(folder.id);
            }}
          >
            <span style={{ display: 'inline-flex', opacity: 0.65, flexShrink: 0 }}>
              {folder.collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
            </span>
            {folder.collapsed ? (
              <Folder size={15} strokeWidth={1.65} style={{ opacity: 0.82, flexShrink: 0 }} />
            ) : (
              <FolderOpen size={15} strokeWidth={1.65} style={{ opacity: 0.82, flexShrink: 0 }} />
            )}

            {isRenaming ? (
              <input
                autoFocus
                data-testid="sidebar-folder-rename-input"
                value={renameFolderVal}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => setRenameFolderVal(e.target.value)}
                onBlur={() => commitFolderRename(folder.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitFolderRename(folder.id);
                  }
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    setRenamingFolderId(null);
                  }
                }}
                onClick={(e) => e.stopPropagation()}
                className="sidebar-inline-input"
              />
            ) : (
              <span className="item-label" title={folder.name}>
                {folder.name}
              </span>
            )}

            {!isRenaming && (
              <span className="item-actions">
                <button
                  type="button"
                  className="icon-btn sm"
                  title="在此文件夹内新建"
                  aria-label={`在 ${folder.name} 中新建`}
                  data-testid="folder-add-btn"
                  onClick={(e) => openCreateDropdown(e, folder.id)}
                >
                  <Plus size={13} />
                </button>
                <button
                  type="button"
                  className="icon-btn sm"
                  title="文件夹操作"
                  aria-label={`文件夹操作 ${folder.name}`}
                  data-testid="folder-more-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    const r = e.currentTarget.getBoundingClientRect();
                    openFolderMenu(folder.id, r.right + 4, r.top);
                  }}
                >
                  <MoreHorizontal size={13} />
                </button>
              </span>
            )}
          </div>

          {!folder.collapsed && (
            <div>
              {folderDocs.map((d) => renderDocRow(d, depth + 1))}
              {renderFolderTree(folder.id, depth + 1)}
              {isEmpty && (
                <div
                  style={{
                    paddingLeft: 38 + depth * 16,
                    paddingTop: 3,
                    paddingBottom: 5,
                    fontSize: 12,
                    color: 'var(--text-disabled)',
                  }}
                >
                  空文件夹（点 + 新建或拖入文档）
                </div>
              )}
            </div>
          )}
        </div>
      );
    });
  };

  return (
    <aside className={`sidebar ${open ? '' : 'collapsed'}`} aria-label="侧边导航栏" onContextMenu={(e) => e.preventDefault()}>
      <div className="sidebar-top">
        <div className="user-chip">
          <span className="avatar-dot">J</span>
          <span>采荷笔记</span>
        </div>
        <button
          type="button"
          className="icon-btn"
          title="收起侧栏"
          aria-label="收起侧栏"
          onClick={onClose}
        >
          <PanelLeftClose size={17} strokeWidth={1.65} />
        </button>
      </div>

      <div className="sidebar-search-row">
        <button
          type="button"
          className="sidebar-search-btn"
          aria-label="全局搜索文档"
          onClick={onOpenGlobalSearch}
        >
          <Search size={14} strokeWidth={1.7} />
          <span>⌘+⇧+F 搜索</span>
        </button>
        <button
          type="button"
          className="sidebar-new-btn"
          title="新建文档 / 文件夹 / 导入 / 模板"
          aria-label="新建"
          data-testid="sidebar-top-plus-btn"
          onClick={(e) => openCreateDropdown(e, null)}
        >
          <Plus size={18} strokeWidth={2.2} />
        </button>
      </div>

      <nav className="sidebar-nav">
        {/* 全部文档 row with [ + ] and [ ⌄ ] */}
        <div
          className={`sidebar-item ${filter === 'all' ? 'active' : ''} ${createMenu?.folderId === null ? 'menu-open' : ''} ${dropFolderTarget === 'ROOT' ? 'folder-drop-over' : ''}`}
          data-testid="sidebar-all-docs-row"
          role="button"
          tabIndex={0}
          onClick={() => {
            if (renamingAllDocs) return;
            onSelectFilter('all');
            setAllExpanded((v) => !v);
          }}
          onContextMenu={openAllDocsMenu}
          onDragOver={(e) => {
            if (!draggingDocId) return;
            e.preventDefault();
            dragOverFolder('ROOT');
          }}
          onDragLeave={() => {
            if (dropFolderTarget === 'ROOT') setDropFolderTarget(null);
          }}
          onDrop={(e) => {
            e.preventDefault();
            dropOnFolder('ROOT');
          }}
        >
          <Folder size={16} strokeWidth={1.65} style={{ opacity: 0.8 }} />
          {renamingAllDocs ? (
            <input
              autoFocus
              className="sidebar-inline-input"
              data-testid="sidebar-all-docs-rename-input"
              value={allDocsVal}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => setAllDocsVal(e.target.value)}
              onBlur={() => commitAllDocsRename(allDocsVal)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitAllDocsRename(allDocsVal);
                }
                if (e.key === 'Escape') {
                  e.preventDefault();
                  setAllDocsVal(allDocsLabel);
                  setRenamingAllDocs(false);
                }
              }}
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <span className="item-label">{allDocsLabel}</span>
          )}
          <span className="all-docs-controls">
            <button
              type="button"
              className={`icon-btn sm ${createMenu?.folderId === null ? 'active' : ''}`}
              title="新建文档 / 文件夹 / 导入 / 从模板创建"
              aria-label="全部文档新建菜单"
              data-testid="all-docs-plus-btn"
              onClick={(e) => openCreateDropdown(e, null)}
            >
              <Plus size={15} strokeWidth={1.9} />
            </button>
            <button
              type="button"
              className="icon-btn sm"
              title={allExpanded ? '收起文档列表' : '展开文档列表'}
              aria-label={allExpanded ? '收起文档列表' : '展开文档列表'}
              onClick={(e) => {
                e.stopPropagation();
                onSelectFilter('all');
                setAllExpanded((v) => !v);
              }}
            >
              {allExpanded ? <ChevronDown size={15} strokeWidth={1.8} /> : <ChevronRight size={15} strokeWidth={1.8} />}
            </button>
          </span>
        </div>

        {filter === 'trash' && (
          <div style={{ marginTop: 6 }}>
            <div style={{ padding: '4px 10px 6px', fontSize: 12, color: 'var(--text-muted)' }}>
              回收站 ({trashedDocs.length})
            </div>
            {trashedDocs.length === 0 ? (
              <div style={{ padding: '10px 16px', fontSize: 12.5, color: 'var(--text-muted)' }}>
                回收站是空的
              </div>
            ) : (
              trashedDocs.map((d) => (
                <div key={d.id} className="sidebar-item">
                  <FileText size={14} style={{ opacity: 0.5 }} />
                  <span className="item-label" style={{ opacity: 0.72 }}>
                    {d.title || '无标题文档'}
                  </span>
                  <button
                    type="button"
                    className="icon-btn sm"
                    title="恢复文档"
                    onClick={() => onRestoreDoc(d.id)}
                  >
                    <RotateCcw size={13} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn sm"
                    title="彻底删除"
                    style={{ color: '#e53935' }}
                    onClick={() => onPermanentDeleteDoc(d.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {filter === 'all' && allExpanded && (
          <div style={{ marginTop: 2 }}>
            {rootDocs.map((d) => renderDocRow(d, 0))}
            {renderFolderTree(null, 0)}
          </div>
        )}
      </nav>

      <div className="sidebar-footer">
        <button
          type="button"
          className={`sidebar-footer-btn ${filter === 'trash' ? 'active' : ''}`}
          onClick={() => onSelectFilter(filter === 'trash' ? 'all' : 'trash')}
        >
          <Trash2 size={15} strokeWidth={1.65} />
          <span>回收站{trashedDocs.length ? ` (${trashedDocs.length})` : ''}</span>
        </button>
        <button
          type="button"
          className={`sidebar-footer-btn ${themeMenu ? 'active' : ''}`}
          title="外观主题"
          aria-label="外观主题"
          data-testid="theme-menu-btn"
          onClick={toggleThemeMenu}
        >
          {theme === 'system' ? (
            <Monitor size={15} strokeWidth={1.65} />
          ) : theme === 'light' ? (
            <Sun size={15} strokeWidth={1.65} />
          ) : (
            <Moon size={15} strokeWidth={1.65} />
          )}
          <span>{theme === 'system' ? '跟随系统' : theme === 'light' ? '浅色' : '深色'}</span>
        </button>
      </div>

      <SidebarMenus
        menus={menus}
        folders={folders}
        allDocsLabel={allDocsLabel}
        theme={theme}
        onNewDoc={onNewDoc}
        onOpenImportFile={onOpenImportFile}
        onOpenTemplateGallery={onOpenTemplateGallery}
        onDeleteFolder={onDeleteFolder}
        onDuplicateDoc={onDuplicateDoc}
        onTrashDoc={onTrashDoc}
        onMoveDocToFolder={onMoveDocToFolder}
        onSetTheme={onSetTheme}
        setAllExpanded={setAllExpanded}
      />
    </aside>
  );
};
