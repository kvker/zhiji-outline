import React from 'react';
import {
  ChevronRight,
  FilePlus,
  FileText,
  FileUp,
  Folder,
  FolderInput,
  FolderPlus,
  LayoutGrid,
  Monitor,
  Moon,
  Pencil,
  Sun,
  Trash2,
} from 'lucide-react';
import type { FolderItem } from '../types';
import type { useSidebarMenus } from '../features/sidebar/useSidebarMenus';

interface SidebarMenusProps {
  menus: ReturnType<typeof useSidebarMenus>;
  folders: FolderItem[];
  allDocsLabel: string;
  theme: 'system' | 'light' | 'dark';
  onNewDoc: (folderId?: string | null) => void;
  onOpenImportFile: (format: 'md' | 'opml' | 'txt', folderId: string | null) => void;
  onOpenTemplateGallery: (folderId: string | null) => void;
  onDeleteFolder: (folderId: string) => void;
  onDuplicateDoc: (docId: string) => void;
  onTrashDoc: (docId: string) => void;
  onMoveDocToFolder: (docId: string, folderId: string | null) => void;
  onSetTheme: (theme: 'system' | 'light' | 'dark') => void;
  setAllExpanded: React.Dispatch<React.SetStateAction<boolean>>;
}

/** All sidebar popovers: all-docs menu, theme menu, create menu, folder/doc context menus. */
export const SidebarMenus: React.FC<SidebarMenusProps> = ({
  menus,
  folders,
  allDocsLabel,
  theme,
  onNewDoc,
  onOpenImportFile,
  onOpenTemplateGallery,
  onDeleteFolder,
  onDuplicateDoc,
  onTrashDoc,
  onMoveDocToFolder,
  onSetTheme,
  setAllExpanded,
}) => {
  const {
    allDocsMenu,
    setAllDocsMenu,
    createMenu,
    setCreateMenu,
    importSubOpen,
    setImportSubOpen,
    themeMenu,
    setThemeMenu,
    menuDoc,
    setMenuDoc,
    moveSubOpen,
    setMoveSubOpen,
    menuFolder,
    setMenuFolder,
    startCreateFolderInline,
    startDocRename,
    startFolderRename,
    startAllDocsRename,
  } = menus;

  return (
    <>
      {allDocsMenu && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 75 }} onClick={() => setAllDocsMenu(null)} />
          <div
            className="menu-popover"
            data-testid="all-docs-context-menu"
            style={{ left: allDocsMenu.x, top: Math.min(allDocsMenu.y, window.innerHeight - 80), minWidth: 140 }}
          >
            <button type="button" className="menu-item" data-testid="all-docs-menu-rename" onClick={startAllDocsRename}>
              <Pencil size={14} />
              <span>重命名</span>
            </button>
          </div>
        </>
      )}

      {themeMenu && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 75 }} onClick={() => setThemeMenu(null)} />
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
              onClick={() => startCreateFolderInline(createMenu.folderId)}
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
              {([
                ['md', 'Markdown (.md)'],
                ['opml', '幕布 / OPML (.opml)'],
                ['txt', '纯文本 (.txt)'],
              ] as const).map(([format, label]) => (
                <button
                  key={format}
                  type="button"
                  className="menu-item"
                  data-testid={`import-format-${format}`}
                  onClick={() => {
                    const target = createMenu.folderId;
                    setCreateMenu(null);
                    setImportSubOpen(false);
                    onOpenImportFile(format, target);
                  }}
                >
                  <FileText size={15} />
                  <span>{label}</span>
                </button>
              ))}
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
              onClick={() => startFolderRename(menuFolder.id)}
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
              onClick={() => startCreateFolderInline(menuFolder.id)}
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
              onClick={() => startDocRename(menuDoc.id)}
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
    </>
  );
};
