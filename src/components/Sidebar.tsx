import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Clock,
  FilePlus,
  FileText,
  FileUp,
  Folder,
  FolderInput,
  FolderOpen,
  FolderPlus,
  LayoutGrid,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
  Sun,
  Trash2,
  Zap,
} from 'lucide-react';
import type { DocItem, FolderItem, SidebarFilter } from '../types';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  docs: DocItem[];
  folders: FolderItem[];
  activeDocId: string;
  filter: SidebarFilter;
  theme: 'light' | 'dark';
  onSelectFilter: (f: SidebarFilter) => void;
  onSelectDoc: (id: string) => void;
  onOpenDaily: () => void;
  onNewDoc: (folderId?: string | null) => void;
  onCreateFolder: (parentId?: string | null) => string; // returns newly created folder ID for inline rename!
  onRenameFolder: (folderId: string, name: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onToggleFolder: (folderId: string) => void;
  onMoveDocToFolder: (docId: string, folderId: string | null) => void;
  onRenameDoc: (docId: string, newTitle: string) => void;
  onToggleStar: (docId: string) => void;
  onDuplicateDoc: (docId: string) => void;
  onTrashDoc: (docId: string) => void;
  onRestoreDoc: (docId: string) => void;
  onPermanentDeleteDoc: (docId: string) => void;
  onOpenImportFile: (format: 'md' | 'opml' | 'txt', folderId: string | null) => void;
  onOpenTemplateGallery: (folderId: string | null) => void;
  onOpenGlobalSearch: () => void;
  onToggleTheme: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  open,
  onClose,
  docs,
  folders,
  activeDocId,
  filter,
  theme,
  onSelectFilter,
  onSelectDoc,
  onOpenDaily,
  onNewDoc,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onToggleFolder,
  onMoveDocToFolder,
  onRenameDoc,
  onToggleStar,
  onDuplicateDoc,
  onTrashDoc,
  onRestoreDoc,
  onPermanentDeleteDoc,
  onOpenImportFile,
  onOpenTemplateGallery,
  onOpenGlobalSearch,
  onToggleTheme,
}) => {
  // '+' creation popover
  const [createMenu, setCreateMenu] = useState<{
    folderId: string | null;
    x: number;
    y: number;
  } | null>(null);
  const [importSubOpen, setImportSubOpen] = useState(false);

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

  const todayNum = new Date().getDate();
  const activeRegularDocs = docs.filter((d) => !d.isDaily && !d.trashed);
  const trashedDocs = docs.filter((d) => d.trashed);
  const rootDocs = activeRegularDocs.filter((d) => !d.folderId);
  const recentDocs = [...activeRegularDocs].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 8);
  const quickDocs = activeRegularDocs.filter((d) => d.starred);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCreateMenu(null);
        setImportSubOpen(false);
        setMenuDoc(null);
        setMoveSubOpen(false);
        setMenuFolder(null);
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
        {doc.starred && !isRenaming && (
          <Star size={12} fill="#f5a623" color="#f5a623" style={{ flexShrink: 0 }} />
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
    <aside className={`sidebar ${open ? '' : 'collapsed'}`} aria-label="侧边导航栏">
      <div className="sidebar-top">
        <div className="user-chip">
          <span className="avatar-dot">J</span>
          <span>采荷 · 本地笔记</span>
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
        <button
          type="button"
          className={`sidebar-item ${filter === 'daily' ? 'active' : ''}`}
          onClick={onOpenDaily}
        >
          <span className="daily-cal-icon">{todayNum}</span>
          <span className="item-label">今日速记</span>
        </button>

        <div className="sidebar-section-label">
          <span>我的文档</span>
        </div>

        <button
          type="button"
          className={`sidebar-item ${filter === 'recent' ? 'active' : ''}`}
          onClick={() => onSelectFilter('recent')}
        >
          <Clock size={16} strokeWidth={1.65} style={{ opacity: 0.78 }} />
          <span className="item-label">最近编辑</span>
        </button>

        <button
          type="button"
          className={`sidebar-item ${filter === 'quick' ? 'active' : ''}`}
          onClick={() => onSelectFilter('quick')}
        >
          <Zap size={16} strokeWidth={1.65} style={{ opacity: 0.78 }} />
          <span className="item-label">快速访问</span>
          {quickDocs.length > 0 && (
            <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{quickDocs.length}</span>
          )}
        </button>

        {/* 全部文档 row with [ + ] and [ ⌄ ] */}
        <div
          className={`sidebar-item ${filter === 'all' ? 'active' : ''} ${createMenu?.folderId === null ? 'menu-open' : ''} ${dropFolderTarget === 'ROOT' ? 'folder-drop-over' : ''}`}
          data-testid="sidebar-all-docs-row"
          role="button"
          tabIndex={0}
          onClick={() => {
            onSelectFilter('all');
            setAllExpanded((v) => !v);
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
          <span className="item-label">全部文档</span>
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

        {filter === 'recent' && (
          <div style={{ marginTop: 2 }}>
            {recentDocs.map((d) => renderDocRow(d, 0))}
          </div>
        )}

        {filter === 'quick' && (
          <div style={{ marginTop: 2 }}>
            {quickDocs.length > 0 ? (
              quickDocs.map((d) => renderDocRow(d, 0))
            ) : (
              <div style={{ padding: '10px 26px', fontSize: 12.5, color: 'var(--text-muted)' }}>
                暂无星标文档
              </div>
            )}
          </div>
        )}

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

        {(filter === 'all' || filter === 'daily') && allExpanded && (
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
          className="sidebar-footer-btn"
          title={theme === 'light' ? '切换深色外观' : '切换浅色外观'}
          onClick={onToggleTheme}
        >
          {theme === 'light' ? <Moon size={15} strokeWidth={1.65} /> : <Sun size={15} strokeWidth={1.65} />}
          <span>{theme === 'light' ? '深色' : '浅色'}</span>
        </button>
      </div>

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
              onMouseEnter={() => setMoveSubOpen(false)}
              onClick={() => {
                onToggleStar(menuDoc.id);
                setMenuDoc(null);
              }}
            >
              <Star size={14} />
              <span>{docs.find((d) => d.id === menuDoc.id)?.starred ? '取消快速访问' : '加入快速访问'}</span>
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
                <span>全部文档（根目录）</span>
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
