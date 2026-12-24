import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FilePlus,
  FileText,
  FileUp,
  Folder,
  FolderInput,
  FolderOpen,
  FolderPlus,
  LayoutGrid,
  Monitor,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sun,
  Trash2,
} from 'lucide-react';
import type { DocItem, FolderItem, SidebarFilter } from '../types';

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
  // '+' creation popover
  const [allDocsMenu, setAllDocsMenu] = useState<{ x: number; y: number } | null>(null);
  const [renamingAllDocs, setRenamingAllDocs] = useState(false);
  const [allDocsVal, setAllDocsVal] = useState(allDocsLabel);
  const [createMenu, setCreateMenu] = useState<{
    folderId: string | null;
    x: number;
    y: number;
  } | null>(null);
  const [importSubOpen, setImportSubOpen] = useState(false);
  const [themeMenu, setThemeMenu] = useState<{ x: number; y: number } | null>(null);

  // Doc & Folder context menus
  const [menuDoc, setMenuDoc] = useState<{ id: string; x: number; y: number } | null>(null);
  const [moveSubOpen, setMoveSubOpen] = useState(false);
  const [menuFolder, setMenuFolder] = useState<{ id: string; x: number; y: number } | null>(null);

  // Inline rename for both Docs and Folders (ZERO window.prompt!)
  const [renamingDocId, setRenamingDocId] = useState<string | null>(null);
  const [renameDocVal, setRenameDocVal] = useState('');
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renameFolderVal, setRenameFolderVal] = useState('');

  // Drag-and-drop doc into folder
  const [draggingDocId, setDraggingDocId] = useState<string | null>(null);
  const [dropFolderTarget, setDropFolderTarget] = useState<string | 'ROOT' | null>(null);

  const [allExpanded, setAllExpanded] = useState(true);

  const activeRegularDocs = docs.filter((d) => !d.trashed);
  const trashedDocs = docs.filter((d) => d.trashed);
  const rootDocs = activeRegularDocs.filter((d) => !d.folderId);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCreateMenu(null);
        setImportSubOpen(false);
        setMenuDoc(null);
        setMoveSubOpen(false);
        setMenuFolder(null);
        setThemeMenu(null);
        setAllDocsMenu(null);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, []);

  const openCreateDropdown = (e: React.MouseEvent, folderId: string | null) => {
    e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    setMenuDoc(null);
    setMenuFolder(null);
    setImportSubOpen(false);
    setCreateMenu({
      folderId,
      x: Math.min(r.left, window.innerWidth - 220),
      y: Math.min(r.bottom + 6, window.innerHeight - 210),
    });
  };

  const triggerCreateFolderInline = (parentId: string | null) => {
    setCreateMenu(null);
    setImportSubOpen(false);
    setMenuFolder(null);
    onSelectFilter('all');
    setAllExpanded(true);
    const newId = onCreateFolder(parentId);
    setRenamingFolderId(newId);
    setRenameFolderVal('未命名文件夹');
  };

  const commitDocRename = (docId: string) => {
    const trimmed = renameDocVal.trim();
    if (trimmed) onRenameDoc(docId, trimmed);
    setRenamingDocId(null);
  };

  const commitFolderRename = (folderId: string) => {
    const trimmed = renameFolderVal.trim() || '未命名文件夹';
    onRenameFolder(folderId, trimmed);
    setRenamingFolderId(null);
  };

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
          setDraggingDocId(doc.id);
          e.dataTransfer.effectAllowed = 'move';
        }}
        onDragEnd={() => {
          setDraggingDocId(null);
          setDropFolderTarget(null);
        }}
        onClick={() => !isRenaming && onSelectDoc(doc.id)}
        onContextMenu={(e) => {
          if (isRenaming) return;
          e.preventDefault();
          e.stopPropagation();
          setCreateMenu(null);
          setMenuFolder(null);
          setMoveSubOpen(false);
          setThemeMenu(null);
          setAllDocsMenu(null);
          setMenuDoc({ id: doc.id, x: Math.min(e.clientX, window.innerWidth - 200), y: e.clientY });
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
                setCreateMenu(null);
                setMenuFolder(null);
                setMoveSubOpen(false);
                setMenuDoc({ id: doc.id, x: Math.min(r.right + 4, window.innerWidth - 200), y: r.top });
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
    const childFolders = folders.filter((f) => (f.parentId || null) === parentId);
    return childFolders.map((folder) => {
      const folderDocs = activeRegularDocs.filter((d) => d.folderId === folder.id);
      const subFolders = folders.filter((f) => (f.parentId || null) === folder.id);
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
              setCreateMenu(null);
              setMenuDoc(null);
              setThemeMenu(null);
              setAllDocsMenu(null);
              setMenuFolder({ id: folder.id, x: Math.min(e.clientX, window.innerWidth - 200), y: e.clientY });
            }}
            onDragOver={(e) => {
              if (!draggingDocId) return;
              e.preventDefault();
              setDropFolderTarget(folder.id);
            }}
            onDragLeave={() => {
              if (dropFolderTarget === folder.id) setDropFolderTarget(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (draggingDocId) {
                onMoveDocToFolder(draggingDocId, folder.id);
              }
              setDraggingDocId(null);
              setDropFolderTarget(null);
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
                    setCreateMenu(null);
                    setMenuDoc(null);
                    setMenuFolder({ id: folder.id, x: Math.min(r.right + 4, window.innerWidth - 200), y: r.top });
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
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setCreateMenu(null);
            setMenuDoc(null);
            setMenuFolder(null);
            setThemeMenu(null);
            setAllDocsMenu({ x: Math.min(e.clientX, window.innerWidth - 170), y: e.clientY });
          }}
          onDragOver={(e) => {
            if (!draggingDocId) return;
            e.preventDefault();
            setDropFolderTarget('ROOT');
          }}
          onDragLeave={() => {
            if (dropFolderTarget === 'ROOT') setDropFolderTarget(null);
          }}
          onDrop={(e) => {
            e.preventDefault();
            if (draggingDocId) onMoveDocToFolder(draggingDocId, null);
            setDraggingDocId(null);
            setDropFolderTarget(null);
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
              onBlur={() => {
                onRenameAllDocs(allDocsVal.trim() || '全部文档');
                setRenamingAllDocs(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onRenameAllDocs(allDocsVal.trim() || '全部文档');
                  setRenamingAllDocs(false);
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
          onClick={(e) => {
            if (themeMenu) {
              setThemeMenu(null);
              return;
            }
            const r = e.currentTarget.getBoundingClientRect();
            setCreateMenu(null);
            setMenuDoc(null);
            setMenuFolder(null);
            setThemeMenu({
              x: Math.max(8, r.left),
              y: Math.max(8, r.top - 116),
            });
          }}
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

      {allDocsMenu && (
        <>
          <div
            style={{ position: 'fixed', inset: 0, zIndex: 75 }}
            onClick={() => setAllDocsMenu(null)}
          />
          <div
            className="menu-popover"
            data-testid="all-docs-context-menu"
            style={{ left: allDocsMenu.x, top: Math.min(allDocsMenu.y, window.innerHeight - 80), minWidth: 140 }}
          >
            <button
              type="button"
              className="menu-item"
              data-testid="all-docs-menu-rename"
              onClick={() => {
                setAllDocsVal(allDocsLabel);
                setRenamingAllDocs(true);
                setAllDocsMenu(null);
              }}
            >
              <Pencil size={14} />
              <span>重命名</span>
            </button>
          </div>
        </>
      )}

      {themeMenu && (
        <>
          <div
            style={{ position: 'fixed', inset: 0, zIndex: 75 }}
            onClick={() => setThemeMenu(null)}
          />
          <div
            className="menu-popover"
            data-testid="theme-menu"
            style={{ left: themeMenu.x, top: themeMenu.y, minWidth: 150 }}
          >
            {([
              ['system', '跟随系统', Monitor],
              ['light', '浅色', Sun],
              ['dark', '深色', Moon],
            ] as const).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                className="menu-item"
                data-testid={`theme-option-${key}`}
                style={theme === key ? { color: 'var(--accent)', fontWeight: 600 } : undefined}
                onClick={() => {
                  onSetTheme(key);
                  setThemeMenu(null);
                }}
              >
                <Icon size={15} strokeWidth={1.65} />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {/* '+' Creation Dropdown */}
      {createMenu && (
        <>
          <div
            style={{ position: 'fixed', inset: 0, zIndex: 75 }}
            onClick={() => {
              setCreateMenu(null);
              setImportSubOpen(false);
            }}
          />
          <div
            className="menu-popover"
            data-testid="create-dropdown-menu"
            style={{ left: createMenu.x, top: createMenu.y, minWidth: 196 }}
          >
            <button
              type="button"
              className="menu-item"
              data-testid="create-menu-new-doc"
              onMouseEnter={() => setImportSubOpen(false)}
              onClick={() => {
                const target = createMenu.folderId;
                setCreateMenu(null);
                setAllExpanded(true);
                onNewDoc(target);
              }}
            >
              <FilePlus size={16} strokeWidth={1.65} />
              <span>新建文档</span>
            </button>

            <button
              type="button"
              className="menu-item"
              data-testid="create-menu-new-folder"
              onMouseEnter={() => setImportSubOpen(false)}
              onClick={() => triggerCreateFolderInline(createMenu.folderId)}
            >
              <FolderPlus size={16} strokeWidth={1.65} />
              <span>新建文件夹</span>
            </button>

            <button
              type="button"
              className="menu-item"
              data-testid="create-menu-import"
              onMouseEnter={() => setImportSubOpen(true)}
              onClick={() => setImportSubOpen(true)}
            >
              <FileUp size={16} strokeWidth={1.65} />
              <span>导入文件</span>
              <ChevronRight size={14} style={{ marginLeft: 'auto', opacity: 0.6 }} />
            </button>

            <button
              type="button"
              className="menu-item"
              data-testid="create-menu-template"
              onMouseEnter={() => setImportSubOpen(false)}
              onClick={() => {
                const target = createMenu.folderId;
                setCreateMenu(null);
                onOpenTemplateGallery(target);
              }}
            >
              <LayoutGrid size={16} strokeWidth={1.65} />
              <span>从模板创建</span>
            </button>
          </div>

          {importSubOpen && (
            <div
              className="menu-popover"
              data-testid="create-menu-import-sub"
              style={{
                left: Math.min(createMenu.x + 200, window.innerWidth - 200),
                top: createMenu.y + 66,
                minWidth: 186,
              }}
            >
              <button
                type="button"
                className="menu-item"
                data-testid="import-format-md"
                onClick={() => {
                  const target = createMenu.folderId;
                  setCreateMenu(null);
                  setImportSubOpen(false);
                  onOpenImportFile('md', target);
                }}
              >
                <FileText size={15} />
                <span>Markdown (.md)</span>
              </button>
              <button
                type="button"
                className="menu-item"
                data-testid="import-format-opml"
                onClick={() => {
                  const target = createMenu.folderId;
                  setCreateMenu(null);
                  setImportSubOpen(false);
                  onOpenImportFile('opml', target);
                }}
              >
                <FileText size={15} />
                <span>幕布 / OPML (.opml)</span>
              </button>
              <button
                type="button"
                className="menu-item"
                data-testid="import-format-txt"
                onClick={() => {
                  const target = createMenu.folderId;
                  setCreateMenu(null);
                  setImportSubOpen(false);
                  onOpenImportFile('txt', target);
                }}
              >
                <FileText size={15} />
                <span>纯文本 (.txt)</span>
              </button>
            </div>
          )}
        </>
      )}

      {/* Folder context menu */}
      {menuFolder && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 75 }} onClick={() => setMenuFolder(null)} />
          <div
            className="menu-popover"
            data-testid="folder-context-menu"
            style={{ left: menuFolder.x, top: Math.min(menuFolder.y, window.innerHeight - 210), minWidth: 176 }}
          >
            <button
              type="button"
              className="menu-item"
              data-testid="folder-menu-rename"
              onClick={() => {
                const target = folders.find((f) => f.id === menuFolder.id);
                setRenameFolderVal(target?.name || '');
                setRenamingFolderId(menuFolder.id);
                setMenuFolder(null);
              }}
            >
              <Pencil size={14} />
              <span>重命名</span>
            </button>
            <button
              type="button"
              className="menu-item"
              data-testid="folder-menu-new-doc"
              onClick={() => {
                const fid = menuFolder.id;
                setMenuFolder(null);
                onNewDoc(fid);
              }}
            >
              <FilePlus size={14} />
              <span>新建文档</span>
            </button>
            <button
              type="button"
              className="menu-item"
              data-testid="folder-menu-new-sub"
              onClick={() => triggerCreateFolderInline(menuFolder.id)}
            >
              <FolderPlus size={14} />
              <span>新建子文件夹</span>
            </button>
            <div className="menu-divider" />
            <button
              type="button"
              className="menu-item danger"
              data-testid="folder-menu-delete"
              onClick={() => {
                onDeleteFolder(menuFolder.id);
                setMenuFolder(null);
              }}
            >
              <Trash2 size={14} />
              <span>删除文件夹</span>
            </button>
          </div>
        </>
      )}

      {/* Document context menu */}
      {menuDoc && (
        <>
          <div
            style={{ position: 'fixed', inset: 0, zIndex: 75 }}
            onClick={() => {
              setMenuDoc(null);
              setMoveSubOpen(false);
            }}
          />
          <div
            className="menu-popover"
            style={{ left: menuDoc.x, top: Math.min(menuDoc.y, window.innerHeight - 240), minWidth: 184 }}
          >
            <button
              type="button"
              className="menu-item"
              onMouseEnter={() => setMoveSubOpen(false)}
              onClick={() => {
                const target = docs.find((d) => d.id === menuDoc.id);
                setRenameDocVal(target?.title || '');
                setRenamingDocId(menuDoc.id);
                setMenuDoc(null);
              }}
            >
              <Pencil size={14} />
              <span>重命名</span>
            </button>
            <button
              type="button"
              className="menu-item"
              onMouseEnter={() => setMoveSubOpen(true)}
              onClick={() => setMoveSubOpen(true)}
            >
              <FolderInput size={14} />
              <span>移动到文件夹</span>
              <ChevronRight size={13} style={{ marginLeft: 'auto', opacity: 0.6 }} />
            </button>
            <button
              type="button"
              className="menu-item"
              onMouseEnter={() => setMoveSubOpen(false)}
              onClick={() => {
                onDuplicateDoc(menuDoc.id);
                setMenuDoc(null);
              }}
            >
              <span>创建副本</span>
            </button>
            <div className="menu-divider" />
            <button
              type="button"
              className="menu-item danger"
              onClick={() => {
                onTrashDoc(menuDoc.id);
                setMenuDoc(null);
              }}
            >
              <Trash2 size={14} />
              <span>移入回收站</span>
            </button>
          </div>

          {moveSubOpen && (
            <div
              className="menu-popover"
              style={{
                left: Math.min(menuDoc.x + 188, window.innerWidth - 190),
                top: Math.min(menuDoc.y + 62, window.innerHeight - 220),
                minWidth: 176,
              }}
            >
              <button
                type="button"
                className="menu-item"
                onClick={() => {
                  onMoveDocToFolder(menuDoc.id, null);
                  setMenuDoc(null);
                  setMoveSubOpen(false);
                }}
              >
                <Folder size={14} />
                <span>{allDocsLabel}（根目录）</span>
              </button>
              {folders.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className="menu-item"
                  onClick={() => {
                    onMoveDocToFolder(menuDoc.id, f.id);
                    setMenuDoc(null);
                    setMoveSubOpen(false);
                  }}
                >
                  <Folder size={14} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </aside>
  );
};
