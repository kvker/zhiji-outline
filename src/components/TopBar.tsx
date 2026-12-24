import React, { useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  Cloud,
  ChevronsDownUp,
  ChevronsUpDown,
  CloudUpload,
  Download,
  Eye,
  GitBranch,
  History,
  Keyboard,
  LayoutGrid,
  List,
  MoreHorizontal,
  PanelLeftOpen,
  Presentation,
  Printer,
  Redo2,
  Search,
  Share,
  SlidersHorizontal,
  Trash2,
  Undo2,
} from 'lucide-react';
import type { DisplaySettings, DocItem, FeatureSwitches, OutlineNode } from '../types';
import { countStats, stripHtml } from '../utils/tree';

interface TopBarProps {
  doc: DocItem;
  drilledPath: OutlineNode[];
  sidebarOpen: boolean;
  viewMode: 'outline' | 'mindmap';
  allCollapsed: boolean;
  canUndo: boolean;
  canRedo: boolean;
  display: DisplaySettings;
  features: FeatureSwitches;
  onOpenSidebar: () => void;
  onSelectDrill: (nodeId: string | null) => void;
  onToggleViewMode: () => void;
  onToggleCollapseAll: () => void;
  onToggleFind: () => void;
  onOpenShare: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onOpenHistory: () => void;
  onUpdateDisplay: (patch: Partial<DisplaySettings>) => void;
  onUpdateFeatures: (patch: Partial<FeatureSwitches>) => void;
  onSaveAsTemplate: () => void;
  onTriggerUploadMd: () => void;
  onOpenExport: () => void;
  onOpenSync: () => void;
  onPrint: () => void;
  onOpenPresent: () => void;
  onOpenTutorial: () => void;
  onOpenShortcuts: () => void;
  onTrashDoc: () => void;
}

function fmtTime(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const TopBar: React.FC<TopBarProps> = ({
  doc,
  drilledPath,
  sidebarOpen,
  viewMode,
  allCollapsed,
  canUndo,
  canRedo,
  display,
  features,
  onOpenSidebar,
  onSelectDrill,
  onToggleViewMode,
  onToggleCollapseAll,
  onToggleFind,
  onOpenShare,
  onUndo,
  onRedo,
  onOpenHistory,
  onUpdateDisplay,
  onUpdateFeatures,
  onSaveAsTemplate,
  onTriggerUploadMd,
  onOpenExport,
  onOpenSync,
  onPrint,
  onOpenPresent,
  onOpenTutorial,
  onOpenShortcuts,
  onTrashDoc,
}) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const [subPanel, setSubPanel] = useState<'display' | 'features' | null>(null);
  const stats = countStats(doc.nodes);

  const closeAll = () => {
    setMoreOpen(false);
    setSubPanel(null);
  };

  return (
    <header className="topbar">
      <div className="topbar-left">
        {!sidebarOpen && (
          <button
            type="button"
            className="icon-btn"
            title="展开侧栏"
            aria-label="展开侧栏"
            onClick={onOpenSidebar}
          >
            <PanelLeftOpen size={17} strokeWidth={1.65} />
          </button>
        )}
        <nav className="breadcrumb" aria-label="文档路径">
          <button
            type="button"
            className="breadcrumb-btn"
            onClick={() => onSelectDrill(null)}
          >
            {doc.isDaily ? '今日速记' : '我的文档'}
          </button>
          <span>/</span>
          <button
            type="button"
            className={`breadcrumb-btn ${drilledPath.length === 0 ? 'current' : ''}`}
            onClick={() => onSelectDrill(null)}
          >
            {doc.title || '无标题文档'}
          </button>
          {drilledPath.map((node, idx) => (
            <React.Fragment key={node.id}>
              <span>/</span>
              <button
                type="button"
                className={`breadcrumb-btn ${idx === drilledPath.length - 1 ? 'current' : ''}`}
                onClick={() => onSelectDrill(node.id)}
              >
                {stripHtml(node.html) || '未命名主题'}
              </button>
            </React.Fragment>
          ))}
        </nav>
      </div>

      <div className="topbar-right">
        <span className="save-status" data-testid="save-status">已保存</span>
        <span className="avatar-dot with-badge" title="本地笔记">枝</span>

        <button
          type="button"
          className={`mindmap-pill-btn ${viewMode === 'mindmap' ? 'outline-active' : ''}`}
          data-testid="toggle-view-btn"
          title={viewMode === 'outline' ? '切换思维导图 (⌘+⌥+⇧+M)' : '返回大纲笔记 (⌘+⌥+⇧+M)'}
          onClick={onToggleViewMode}
        >
          {viewMode === 'outline' ? (
            <>
              <GitBranch size={15} strokeWidth={1.85} />
              <span>思维导图</span>
            </>
          ) : (
            <>
              <List size={15} strokeWidth={1.85} />
              <span>大纲笔记</span>
            </>
          )}
        </button>

        <button
          type="button"
          className="icon-btn"
          title={allCollapsed ? '全部展开 (⌘+⌥+1/2/3 按层级展开)' : '全部折叠 (⌘+⌥+1/2/3 按层级展开)'}
          aria-label={allCollapsed ? '全部展开' : '全部折叠'}
          data-testid="toggle-collapse-all"
          onClick={onToggleCollapseAll}
        >
          {allCollapsed ? (
            <ChevronsUpDown size={17} strokeWidth={1.65} />
          ) : (
            <ChevronsDownUp size={17} strokeWidth={1.65} />
          )}
        </button>

        <button
          type="button"
          className="icon-btn"
          title="文档内查找 (⌘F)"
          aria-label="文档内查找"
          data-testid="open-find-btn"
          onClick={onToggleFind}
        >
          <Search size={17} strokeWidth={1.65} />
        </button>

        <button
          type="button"
          className="icon-btn"
          title="分享与导出"
          aria-label="分享与协作"
          data-testid="open-share-btn"
          onClick={onOpenShare}
        >
          <Share size={17} strokeWidth={1.65} />
        </button>

        <button
          type="button"
          className={`icon-btn ${moreOpen ? 'active' : ''}`}
          title="更多"
          aria-label="更多操作"
          data-testid="doc-more-btn"
          onClick={() => {
            setMoreOpen((v) => !v);
            setSubPanel(null);
          }}
        >
          <MoreHorizontal size={18} strokeWidth={1.7} />
        </button>
      </div>

      {/* More Menu */}
      {moreOpen && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 75 }} onClick={closeAll} />
          <div
            className="menu-popover"
            data-testid="doc-more-menu"
            style={{ top: 54, right: 14, width: 238 }}
          >
            <button
              type="button"
              className="menu-item"
              disabled={!canUndo}
              onClick={() => { onUndo(); closeAll(); }}
            >
              <Undo2 size={15} strokeWidth={1.65} />
              <span>撤销</span>
              <span className="menu-shortcut">⌘ + Z</span>
            </button>
            <button
              type="button"
              className="menu-item"
              disabled={!canRedo}
              onClick={() => { onRedo(); closeAll(); }}
            >
              <Redo2 size={15} strokeWidth={1.65} />
              <span>重做</span>
              <span className="menu-shortcut">⇧ + ⌘ + Z</span>
            </button>
            <button
              type="button"
              className="menu-item"
              onClick={() => { onOpenHistory(); closeAll(); }}
            >
              <History size={15} strokeWidth={1.65} />
              <span>历史版本</span>
            </button>

            <div className="menu-divider" />

            <button
              type="button"
              className="menu-item"
              data-testid="menu-display-settings"
              onMouseEnter={() => setSubPanel('display')}
              onClick={() => setSubPanel('display')}
            >
              <Eye size={15} strokeWidth={1.65} />
              <span>显示设置</span>
              <ChevronRight size={14} style={{ marginLeft: 'auto', opacity: 0.6 }} />
            </button>
            <button
              type="button"
              className="menu-item"
              data-testid="menu-feature-switches"
              onMouseEnter={() => setSubPanel('features')}
              onClick={() => setSubPanel('features')}
            >
              <SlidersHorizontal size={15} strokeWidth={1.65} />
              <span>功能开关</span>
              <ChevronRight size={14} style={{ marginLeft: 'auto', opacity: 0.6 }} />
            </button>

            <div className="menu-divider" />

            <button
              type="button"
              className="menu-item"
              data-testid="menu-save-template"
              onMouseEnter={() => setSubPanel(null)}
              onClick={() => { onSaveAsTemplate(); closeAll(); }}
            >
              <LayoutGrid size={15} strokeWidth={1.65} />
              <span>保存为模板</span>
            </button>
            <button
              type="button"
              className="menu-item"
              onMouseEnter={() => setSubPanel(null)}
              onClick={() => { onTriggerUploadMd(); closeAll(); }}
            >
              <CloudUpload size={15} strokeWidth={1.65} />
              <span>上传文件 (.md)</span>
            </button>
            <button
              type="button"
              className="menu-item"
              onClick={() => { onOpenExport(); closeAll(); }}
            >
              <Download size={15} strokeWidth={1.65} />
              <span>导出 / 下载</span>
            </button>
            <button
              type="button"
              className="menu-item"
              data-testid="menu-webdav-sync"
              onClick={() => { onOpenSync(); closeAll(); }}
            >
              <Cloud size={15} strokeWidth={1.65} />
              <span>云同步 (WebDAV)</span>
            </button>
            <button
              type="button"
              className="menu-item"
              onClick={() => { onPrint(); closeAll(); }}
            >
              <Printer size={15} strokeWidth={1.65} />
              <span>打印</span>
              <span className="menu-shortcut">⌘ + P</span>
            </button>

            <div className="menu-divider" />

            <button
              type="button"
              className="menu-item"
              onClick={() => { onOpenPresent(); closeAll(); }}
            >
              <Presentation size={15} strokeWidth={1.65} />
              <span>演示模式</span>
              <span className="menu-shortcut">⌘+⌥+⇧+P</span>
            </button>

            <div className="menu-divider" />

            <button
              type="button"
              className="menu-item"
              onClick={() => { onOpenTutorial(); closeAll(); }}
            >
              <BookOpen size={15} strokeWidth={1.65} />
              <span>使用教程</span>
            </button>
            <button
              type="button"
              className="menu-item"
              onClick={() => { onOpenShortcuts(); closeAll(); }}
            >
              <Keyboard size={15} strokeWidth={1.65} />
              <span>快捷键列表</span>
              <span className="menu-shortcut">⌘ + /</span>
            </button>

            {!doc.isDaily && (
              <>
                <div className="menu-divider" />
                <button
                  type="button"
                  className="menu-item danger"
                  onClick={() => { onTrashDoc(); closeAll(); }}
                >
                  <Trash2 size={15} strokeWidth={1.65} />
                  <span>删除</span>
                </button>
              </>
            )}

            <div className="menu-divider" />
            <div className="menu-footer-meta">
              <div>文档统计：{stats.topics} 条主题，{stats.chars} 字</div>
              <div>创建时间：{fmtTime(doc.createdAt)}</div>
              <div>最后编辑：{fmtTime(doc.updatedAt)}</div>
            </div>
          </div>

          {/* Submenu: 显示设置 */}
          {subPanel === 'display' && (
            <div
              className="menu-submenu-panel"
              data-testid="submenu-display"
              style={{ top: 152, right: 258, width: 272 }}
            >
              <div className="setting-row">
                <span>外观主题</span>
                <div className="seg-pills">
                  <button
                    type="button"
                    className={`seg-pill ${display.theme === 'light' ? 'active' : ''}`}
                    onClick={() => onUpdateDisplay({ theme: 'light' })}
                  >浅色</button>
                  <button
                    type="button"
                    className={`seg-pill ${display.theme === 'dark' ? 'active' : ''}`}
                    onClick={() => onUpdateDisplay({ theme: 'dark' })}
                  >深色</button>
                </div>
              </div>

              <div className="setting-row">
                <span>字体样式</span>
                <div className="seg-pills">
                  {([['system', '系统'], ['serif', '衬线'], ['mono', '等宽']] as const).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      className={`seg-pill ${display.fontFamily === k ? 'active' : ''}`}
                      onClick={() => onUpdateDisplay({ fontFamily: k })}
                    >{lbl}</button>
                  ))}
                </div>
              </div>

              <div className="setting-row">
                <span>字体大小</span>
                <div className="seg-pills">
                  {([['sm', '小'], ['md', '默认'], ['lg', '大'], ['xl', '特大']] as const).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      className={`seg-pill ${display.fontSize === k ? 'active' : ''}`}
                      onClick={() => onUpdateDisplay({ fontSize: k })}
                    >{lbl}</button>
                  ))}
                </div>
              </div>

              <div className="setting-row">
                <span>描述显示</span>
                <div className="seg-pills">
                  {([['all', '全部'], ['first-line', '首行'], ['hidden', '隐藏']] as const).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      className={`seg-pill ${display.noteDisplay === k ? 'active' : ''}`}
                      onClick={() => onUpdateDisplay({ noteDisplay: k })}
                    >{lbl}</button>
                  ))}
                </div>
              </div>

              <div className="menu-divider" />

              <button
                type="button"
                className="setting-row"
                style={{ width: '100%' }}
                onClick={() => onUpdateDisplay({ relaxedSpacing: !display.relaxedSpacing })}
              >
                <span>行间距宽松</span>
                <span className={`toggle-switch ${display.relaxedSpacing ? 'on' : ''}`} />
              </button>

              <button
                type="button"
                className="setting-row"
                style={{ width: '100%' }}
                onClick={() => onUpdateDisplay({ thumbnailMode: !display.thumbnailMode })}
              >
                <span>缩略图模式</span>
                <span className={`toggle-switch ${display.thumbnailMode ? 'on' : ''}`} />
              </button>

              <button
                type="button"
                className="setting-row"
                style={{ width: '100%' }}
                onClick={() => onUpdateDisplay({ fluidWidth: !display.fluidWidth })}
              >
                <span>宽度自适应</span>
                <span className={`toggle-switch ${display.fluidWidth ? 'on' : ''}`} />
              </button>

              <button
                type="button"
                className="setting-row"
                style={{ width: '100%' }}
                onClick={() => onUpdateDisplay({ paperMode: !display.paperMode })}
              >
                <span>纸张背景</span>
                <span className={`toggle-switch ${display.paperMode ? 'on' : ''}`} />
              </button>
            </div>
          )}

          {/* Submenu: 功能开关 */}
          {subPanel === 'features' && (
            <div
              className="menu-submenu-panel"
              data-testid="submenu-features"
              style={{ top: 186, right: 258, width: 244 }}
            >
              {([
                ['showToc', '大纲目录'],
                ['showHoverToolbar', '悬浮菜单'],
                ['showSlashMenu', '快速菜单 (/)'],
                ['markdownShortcuts', 'Markdown 语法'],
                ['spellCheck', '拼写检查'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className="setting-row"
                  style={{ width: '100%' }}
                  onClick={() => onUpdateFeatures({ [key]: !features[key] })}
                >
                  <span>{label}</span>
                  <span className={`toggle-switch ${features[key] ? 'on' : ''}`} />
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </header>
  );
};
