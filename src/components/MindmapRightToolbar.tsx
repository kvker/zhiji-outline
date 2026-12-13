import React, { useRef, useState } from 'react';
import {
  BookmarkCheck,
  Check,
  History,
  Maximize2,
  MoreHorizontal,
  Palette,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { MindmapStructureConfig, MindmapThemeId } from '../types';
import {
  CUSTOM_BG_PRESETS,
  MINDMAP_THEMES,
  sameStructure,
  STRUCTURE_GROUPS,
} from '../data/mindmapPresets';

interface MindmapRightToolbarProps {
  scale: number;
  structure: MindmapStructureConfig;
  themeId: MindmapThemeId;
  customBg: string;
  historyStructures: MindmapStructureConfig[];
  historyThemes: MindmapThemeId[];
  onChangeScale: (next: number) => void;
  onCenterFit: () => void;
  onChangeStructure: (next: MindmapStructureConfig) => void;
  onChangeTheme: (id: MindmapThemeId) => void;
  onChangeCustomBg: (bg: string) => void;
  onSaveDefaultStructure: () => void;
  onSaveDefaultTheme: () => void;
}

/**
 * Crisp miniature SVG diagram reflecting exact family + nodeShape + lineStyle (matches Mubu Structure panel!)
 */
const StructureThumbSvg: React.FC<{ cfg: MindmapStructureConfig; active?: boolean }> = ({
  cfg,
  active,
}) => {
  const rx = cfg.nodeShape === 'rounded' ? 5 : 1.5;
  const rootFill = active ? '#5856d6' : '#26272c';
  const childFill = active ? '#9b99eb' : '#b2b4be';
  const stroke = active ? '#5856d6' : '#555760';

  const connector = (x1: number, y1: number, x2: number, y2: number, vertical = false) => {
    if (vertical) {
      const my = (y1 + y2) / 2;
      if (cfg.lineStyle === 'curve') return `M ${x1} ${y1} C ${x1} ${my} ${x2} ${my} ${x2} ${y2}`;
      if (cfg.lineStyle === 'round') {
        const dx = x2 > x1 ? 3 : x2 < x1 ? -3 : 0;
        const dy = y2 > y1 ? 3 : -3;
        if (Math.abs(x2 - x1) < 2) return `M ${x1} ${y1} L ${x2} ${y2}`;
        return `M ${x1} ${y1} L ${x1} ${my - dy} Q ${x1} ${my} ${x1 + dx} ${my} L ${x2 - dx} ${my} Q ${x2} ${my} ${x2} ${my + dy} L ${x2} ${y2}`;
      }
      return `M ${x1} ${y1} L ${x1} ${my} L ${x2} ${my} L ${x2} ${y2}`;
    }
    const mx = (x1 + x2) / 2;
    if (cfg.lineStyle === 'curve') return `M ${x1} ${y1} C ${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`;
    if (cfg.lineStyle === 'round') {
      const dx = x2 > x1 ? 3 : -3;
      const dy = y2 > y1 ? 3 : y2 < y1 ? -3 : 0;
      if (Math.abs(y2 - y1) < 2) return `M ${x1} ${y1} L ${x2} ${y2}`;
      return `M ${x1} ${y1} L ${mx - dx} ${y1} Q ${mx} ${y1} ${mx} ${y1 + dy} L ${mx} ${y2 - dy} Q ${mx} ${y2} ${mx + dx} ${y2} L ${x2} ${y2}`;
    }
    return `M ${x1} ${y1} L ${mx} ${y1} L ${mx} ${y2} L ${x2} ${y2}`;
  };

  if (cfg.family === 'mindmap') {
    return (
      <svg width="74" height="46" viewBox="0 0 74 46" fill="none">
        {[10, 23, 36].map((y) => (
          <React.Fragment key={y}>
            <path d={connector(46, 23, 60, y)} stroke={stroke} strokeWidth="1.5" />
            <path d={connector(28, 23, 14, y)} stroke={stroke} strokeWidth="1.5" />
            <rect x="60" y={y - 3.5} width="10" height="7" rx={rx * 0.55} fill={childFill} />
            <rect x="4" y={y - 3.5} width="10" height="7" rx={rx * 0.55} fill={childFill} />
          </React.Fragment>
        ))}
        <rect x="27" y="18" width="20" height="10" rx={rx} fill={rootFill} />
      </svg>
    );
  }

  if (cfg.family === 'logic_right' || cfg.family === 'logic_left') {
    const isLeft = cfg.family === 'logic_left';
    const rootX = isLeft ? 48 : 8;
    const childX = isLeft ? 10 : 54;
    const startX = isLeft ? 48 : 28;
    const endX = isLeft ? 22 : 54;
    return (
      <svg width="74" height="46" viewBox="0 0 74 46" fill="none">
        {[10, 23, 36].map((y) => (
          <React.Fragment key={y}>
            <path d={connector(startX, 23, endX, y)} stroke={stroke} strokeWidth="1.5" />
            <rect x={childX} y={y - 3.5} width="12" height="7" rx={rx * 0.55} fill={childFill} />
          </React.Fragment>
        ))}
        <rect x={rootX} y="18" width="20" height="10" rx={rx} fill={rootFill} />
      </svg>
    );
  }

  if (cfg.family === 'org_down' || cfg.family === 'org_up') {
    const isUp = cfg.family === 'org_up';
    const rootY = isUp ? 31 : 5;
    const childY = isUp ? 7 : 33;
    const y1 = isUp ? 31 : 15;
    const y2 = isUp ? 14 : 33;
    return (
      <svg width="74" height="46" viewBox="0 0 74 46" fill="none">
        {[14, 37, 60].map((x) => (
          <React.Fragment key={x}>
            <path d={connector(37, y1, x, y2, true)} stroke={stroke} strokeWidth="1.5" />
            <rect x={x - 7} y={childY} width="14" height="7" rx={rx * 0.55} fill={childFill} />
          </React.Fragment>
        ))}
        <rect x="25" y={rootY} width="24" height="10" rx={rx} fill={rootFill} />
      </svg>
    );
  }

  if (cfg.family === 'timeline') {
    return (
      <svg width="74" height="46" viewBox="0 0 74 46" fill="none">
        <line x1="20" y1="23" x2="68" y2="23" stroke={stroke} strokeWidth="1.6" />
        <rect x="4" y="18" width="18" height="10" rx={rx} fill={rootFill} />
        <path d={connector(34, 23, 34, 12, true)} stroke={stroke} strokeWidth="1.4" />
        <rect x="27" y="5" width="14" height="7" rx={rx * 0.55} fill={childFill} />
        <path d={connector(49, 23, 49, 34, true)} stroke={stroke} strokeWidth="1.4" />
        <rect x="42" y="34" width="14" height="7" rx={rx * 0.55} fill={childFill} />
        <path d={connector(63, 23, 63, 12, true)} stroke={stroke} strokeWidth="1.4" />
        <rect x="56" y="5" width="14" height="7" rx={rx * 0.55} fill={childFill} />
      </svg>
    );
  }

  // tree_right / tree_left
  const isLeft = cfg.family === 'tree_left';
  return (
    <svg width="74" height="46" viewBox="0 0 74 46" fill="none">
      <rect x={isLeft ? 44 : 10} y="5" width="20" height="9" rx={rx} fill={rootFill} />
      {[21, 30, 39].map((y) => {
        const trunkX = isLeft ? 54 : 20;
        const targetX = isLeft ? 34 : 40;
        const d =
          cfg.lineStyle === 'curve'
            ? `M ${trunkX} 14 C ${trunkX} ${y} ${trunkX} ${y} ${targetX} ${y}`
            : cfg.lineStyle === 'round'
              ? `M ${trunkX} 14 L ${trunkX} ${y - 4} Q ${trunkX} ${y} ${trunkX + (isLeft ? -4 : 4)} ${y} L ${targetX} ${y}`
              : `M ${trunkX} 14 L ${trunkX} ${y} L ${targetX} ${y}`;
        return (
          <React.Fragment key={y}>
            <path d={d} stroke={stroke} strokeWidth="1.5" />
            <rect x={isLeft ? 18 : 40} y={y - 3.5} width="16" height="6.5" rx={rx * 0.5} fill={childFill} />
          </React.Fragment>
        );
      })}
    </svg>
  );
};

export const MindmapRightToolbar: React.FC<MindmapRightToolbarProps> = ({
  scale,
  structure,
  themeId,
  customBg,
  historyStructures,
  historyThemes,
  onChangeScale,
  onCenterFit,
  onChangeStructure,
  onChangeTheme,
  onChangeCustomBg,
  onSaveDefaultStructure,
  onSaveDefaultTheme,
}) => {
  const [zoomHover, setZoomHover] = useState(false);
  const [zoomPinned, setZoomPinned] = useState(false);
  const [panel, setPanel] = useState<'structure' | 'theme' | null>(null);
  const [moreMenu, setMoreMenu] = useState<'structure' | 'theme' | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [bgPickerOpen, setBgPickerOpen] = useState(false);
  const zoomHideRef = useRef<number | null>(null);

  const zoomOpen = zoomHover || zoomPinned;

  const openZoom = () => {
    if (zoomHideRef.current) window.clearTimeout(zoomHideRef.current);
    setZoomHover(true);
  };
  const closeZoomLater = () => {
    if (zoomHideRef.current) window.clearTimeout(zoomHideRef.current);
    zoomHideRef.current = window.setTimeout(() => setZoomHover(false), 260);
  };

  const pct = Math.round(scale * 100);

  return (
    <div
      className="mm-right-toolbar-host"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Vertical 3-slot White Floating Pill */}
      <div className="mm-right-pill" data-testid="mm-right-pill">
        {/* Slot 1: 100% Zoom -> hover slides out horizontal zoom slider bar */}
        <div
          className="mm-right-slot-wrap"
          onMouseEnter={openZoom}
          onMouseLeave={closeZoomLater}
        >
          <button
            type="button"
            className={`mm-right-slot ${zoomOpen ? 'active' : ''}`}
            data-testid="mm-zoom-trigger"
            title="画布缩放与回中 (⌘+ / ⌘-)"
            onClick={() => {
              if (zoomPinned) {
                setZoomPinned(false);
                setZoomHover(false);
              } else {
                setZoomPinned(true);
                setPanel(null);
              }
            }}
          >
            <span style={{ fontSize: 13, fontWeight: 500 }}>{pct}%</span>
          </button>

          {zoomOpen && (
            <div
              className="mm-scale-flyout"
              data-testid="mm-scale-flyout"
              onMouseEnter={openZoom}
              onMouseLeave={closeZoomLater}
            >
              <button
                type="button"
                className="mm-scale-icon-btn"
                title="适应画布并回到中心"
                aria-label="回到中心"
                data-testid="mm-zoom-center"
                onClick={onCenterFit}
              >
                <Maximize2 size={15} strokeWidth={1.8} />
              </button>
              <button
                type="button"
                className="mm-scale-icon-btn"
                title="缩小 (⌘-)"
                aria-label="缩小"
                data-testid="mm-zoom-out"
                onClick={() => onChangeScale(Math.max(0.3, +(scale - 0.1).toFixed(2)))}
              >
                <ZoomOut size={15} strokeWidth={1.8} />
              </button>
              <input
                type="range"
                min={30}
                max={250}
                step={5}
                value={pct}
                aria-label="缩放滑块"
                data-testid="mm-zoom-slider"
                className="mm-zoom-range"
                onChange={(e) => onChangeScale(Number(e.target.value) / 100)}
              />
              <button
                type="button"
                className="mm-scale-icon-btn"
                title="放大 (⌘+)"
                aria-label="放大"
                data-testid="mm-zoom-in"
                onClick={() => onChangeScale(Math.min(2.5, +(scale + 0.1).toFixed(2)))}
              >
                <ZoomIn size={15} strokeWidth={1.8} />
              </button>
            </div>
          )}
        </div>

        {/* Slot 2: Structure Icon */}
        <button
          type="button"
          className={`mm-right-slot ${panel === 'structure' ? 'active' : ''}`}
          title="导图结构（5大类 × 形状 × 连线）"
          aria-label="导图结构"
          data-testid="mm-structure-btn"
          onClick={() => {
            setZoomPinned(false);
            setZoomHover(false);
            setPanel((p) => (p === 'structure' ? null : 'structure'));
            setMoreMenu(null);
            setShowHistory(false);
          }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <rect x="8.5" y="9.5" width="7" height="5" rx="2" fill="currentColor" />
            <rect x="2" y="5" width="4" height="3" rx="1" fill="currentColor" opacity="0.55" />
            <rect x="2" y="10.5" width="4" height="3" rx="1" fill="currentColor" opacity="0.55" />
            <rect x="2" y="16" width="4" height="3" rx="1" fill="currentColor" opacity="0.55" />
            <rect x="18" y="5" width="4" height="3" rx="1" fill="currentColor" opacity="0.55" />
            <rect x="18" y="10.5" width="4" height="3" rx="1" fill="currentColor" opacity="0.55" />
            <rect x="18" y="16" width="4" height="3" rx="1" fill="currentColor" opacity="0.55" />
            <path d="M8.5 12H6M15.5 12H18M7.2 6.5V17.5M16.8 6.5V17.5" stroke="currentColor" strokeWidth="1.2" opacity="0.7" />
          </svg>
        </button>

        {/* Slot 3: Theme / Style Palette Icon */}
        <button
          type="button"
          className={`mm-right-slot ${panel === 'theme' ? 'active' : ''}`}
          title="配色与背景色（15 套内置主题）"
          aria-label="导图配色"
          data-testid="mm-theme-panel-btn"
          onClick={() => {
            setZoomPinned(false);
            setZoomHover(false);
            setPanel((p) => (p === 'theme' ? null : 'theme'));
            setMoreMenu(null);
            setShowHistory(false);
          }}
        >
          <Palette size={21} strokeWidth={1.65} />
        </button>
      </div>

      {/* Floating Panel: 结构 (332px Visual Structure Matrix) */}
      {panel === 'structure' && (
        <div className="mm-side-panel mm-structure-panel" data-testid="mm-structure-panel">
          <div className="mm-side-panel-header">
            <span>结构</span>
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                className="icon-btn sm"
                aria-label="结构更多选项"
                onClick={() => setMoreMenu((m) => (m === 'structure' ? null : 'structure'))}
              >
                <MoreHorizontal size={16} />
              </button>
              {moreMenu === 'structure' && (
                <div className="menu-popover" style={{ position: 'absolute', top: 'calc(100% + 4px)', right: 0, minWidth: 164 }}>
                  <button
                    type="button"
                    className="menu-item"
                    onClick={() => {
                      onSaveDefaultStructure();
                      setMoreMenu(null);
                    }}
                  >
                    <BookmarkCheck size={14} />
                    <span>保存为默认样式</span>
                  </button>
                  <button
                    type="button"
                    className="menu-item"
                    onClick={() => {
                      setShowHistory((v) => !v);
                      setMoreMenu(null);
                    }}
                  >
                    <History size={14} />
                    <span>{showHistory ? '返回全部结构' : '历史结构'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="mm-side-panel-scroll">
            {showHistory ? (
              <div>
                <div className="mm-panel-group-title">最近使用过的结构</div>
                {historyStructures.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)', padding: '14px 4px' }}>
                    暂无历史结构记录
                  </div>
                ) : (
                  <div className="mm-struct-grid">
                    {historyStructures.map((cfg, idx) => {
                      const active = sameStructure(cfg, structure);
                      return (
                        <button
                          key={idx}
                          type="button"
                          className={`mm-struct-card ${active ? 'active' : ''}`}
                          onClick={() => onChangeStructure(cfg)}
                        >
                          <StructureThumbSvg cfg={cfg} active={active} />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              STRUCTURE_GROUPS.map((grp) => (
                <div key={grp.title} style={{ marginBottom: 16 }}>
                  <div className="mm-panel-group-title">{grp.title}</div>
                  <div className="mm-struct-grid">
                    {grp.items.map((item) => {
                      const active = sameStructure(item, structure);
                      return (
                        <button
                          key={item.key}
                          type="button"
                          className={`mm-struct-card ${active ? 'active' : ''}`}
                          data-testid={`mm-struct-${item.key}`}
                          title={item.label}
                          onClick={() =>
                            onChangeStructure({
                              family: item.family,
                              nodeShape: item.nodeShape,
                              lineStyle: item.lineStyle,
                            })
                          }
                        >
                          <StructureThumbSvg cfg={item} active={active} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Floating Panel: 配色 (444px 15 themes + Custom Bg) */}
      {panel === 'theme' && (
        <div className="mm-side-panel mm-theme-panel" data-testid="mm-theme-panel">
          <div className="mm-side-panel-header">
            <span>配色</span>
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                className="icon-btn sm"
                aria-label="配色更多选项"
                onClick={() => setMoreMenu((m) => (m === 'theme' ? null : 'theme'))}
              >
                <MoreHorizontal size={16} />
              </button>
              {moreMenu === 'theme' && (
                <div className="menu-popover" style={{ position: 'absolute', top: 'calc(100% + 4px)', right: 0, minWidth: 164 }}>
                  <button
                    type="button"
                    className="menu-item"
                    onClick={() => {
                      onSaveDefaultTheme();
                      setMoreMenu(null);
                    }}
                  >
                    <BookmarkCheck size={14} />
                    <span>保存为默认样式</span>
                  </button>
                  <button
                    type="button"
                    className="menu-item"
                    onClick={() => {
                      setShowHistory((v) => !v);
                      setMoreMenu(null);
                    }}
                  >
                    <History size={14} />
                    <span>{showHistory ? '返回全部配色' : '历史配色'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="mm-side-panel-scroll">
            {showHistory ? (
              <div>
                <div className="mm-panel-group-title">最近使用过的配色</div>
                <div className="mm-theme-grid">
                  {historyThemes.length === 0 ? (
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)', padding: '14px 4px' }}>
                      暂无历史配色记录
                    </div>
                  ) : (
                    historyThemes.map((id) => {
                      const t = MINDMAP_THEMES.find((x) => x.id === id);
                      if (!t) return null;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          className={`mm-theme-card ${themeId === t.id ? 'active' : ''}`}
                          style={{ background: t.cardBg, color: t.cardTitleFg }}
                          onClick={() => onChangeTheme(t.id)}
                        >
                          <span className="mm-theme-card-name">{t.name}</span>
                          <div className="mm-theme-swatches">
                            <span style={{ background: t.swatches[0], width: 28, height: 14 }} />
                            <span style={{ background: t.swatches[1], width: 16, height: 12 }} />
                            <span style={{ background: t.swatches[2], width: 12, height: 4 }} />
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
              (['简约', '浅色', '深色'] as const).map((grp) => (
                <div key={grp} style={{ marginBottom: 16 }}>
                  <div className="mm-panel-group-title">{grp}</div>
                  <div className="mm-theme-grid">
                    {MINDMAP_THEMES.filter((t) => t.group === grp).map((t) => {
                      const active = themeId === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          className={`mm-theme-card ${active ? 'active' : ''}`}
                          data-testid={`mm-theme-card-${t.id}`}
                          style={{ background: t.cardBg, color: t.cardTitleFg }}
                          onClick={() => onChangeTheme(t.id)}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                            <span className="mm-theme-card-name">{t.name}</span>
                            {active && <Check size={13} color="#5856d6" strokeWidth={2.6} />}
                          </div>
                          <div className="mm-theme-swatches">
                            <span
                              style={{
                                background: t.swatches[0],
                                border: t.id === 'mingxian' ? '1.5px solid #1d1d1f' : 'none',
                                width: 28,
                                height: t.id === 'chunjing' ? 2 : 14,
                              }}
                            />
                            <span
                              style={{
                                background: t.swatches[1],
                                width: 16,
                                height: t.group === '简约' ? 2 : 12,
                              }}
                            />
                            <span
                              style={{
                                background: t.swatches[2],
                                width: 14,
                                height: 3,
                              }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Bottom Custom Canvas Background Color Row */}
          <div className="mm-theme-bg-footer">
            <span>背景色</span>
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                className="mm-bg-swatch-trigger"
                data-testid="mm-bg-color-trigger"
                title="自定义画布背景色"
                style={{ background: customBg || 'var(--bg-paper)' }}
                onClick={() => setBgPickerOpen((v) => !v)}
              />
              {bgPickerOpen && (
                <div className="mm-bg-popover" data-testid="mm-bg-popover">
                  {CUSTOM_BG_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      className={`mm-bg-chip ${customBg === p.value ? 'active' : ''}`}
                      title={p.label}
                      style={{ background: p.value || 'linear-gradient(135deg, #fff 48%, #ddd 52%)' }}
                      onClick={() => {
                        onChangeCustomBg(p.value);
                        setBgPickerOpen(false);
                      }}
                    />
                  ))}
                  <input
                    type="color"
                    title="自定义任意颜色"
                    value={customBg || '#ffffff'}
                    onChange={(e) => onChangeCustomBg(e.target.value)}
                    style={{ width: 24, height: 24, border: 0, padding: 0, background: 'none', cursor: 'pointer' }}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
