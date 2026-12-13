import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, Pin, PinOff } from 'lucide-react';
import type { OutlineNode } from '../types';
import { stripHtml } from '../utils/tree';

interface RightTocProps {
  nodes: OutlineNode[];
  activeNodeId: string | null;
  pinned: boolean;
  collapsedIds: Set<string>;
  onChangeCollapsedIds: (next: Set<string>) => void;
  onTogglePin: () => void;
  onJumpToNode: (nodeId: string) => void;
}

export const RightToc: React.FC<RightTocProps> = ({
  nodes,
  activeNodeId,
  pinned,
  collapsedIds,
  onChangeCollapsedIds,
  onTogglePin,
  onJumpToNode,
}) => {
  const [hovered, setHovered] = useState(false);
  const hideTimer = useRef<number | null>(null);

  // Collect all expandable ids in TOC
  const allParentIds = useMemo(() => {
    const ids: string[] = [];
    const walk = (list: OutlineNode[]) => {
      for (const n of list) {
        if (n.children.length > 0) {
          ids.push(n.id);
          walk(n.children);
        }
      }
    };
    walk(nodes);
    return ids;
  }, [nodes]);

  const allTocCollapsed = allParentIds.length > 0 && allParentIds.every((id) => collapsedIds.has(id));

  const toggleAllToc = () => {
    if (allTocCollapsed) {
      onChangeCollapsedIds(new Set());
    } else {
      onChangeCollapsedIds(new Set(allParentIds));
    }
  };

  const toggleSingleToc = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = new Set(collapsedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChangeCollapsedIds(next);
  };

  useEffect(() => {
    return () => {
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
    };
  }, []);

  // Flatten visible TOC items according to TOC's independent collapse state
  const tocItems = useMemo(() => {
    const out: Array<{ id: string; text: string; depth: number; hasChildren: boolean; isCollapsed: boolean }> = [];
    const walk = (list: OutlineNode[], depth: number) => {
      for (const n of list) {
        const text = stripHtml(n.html).trim() || (n.images?.length ? '[图片]' : '无标题主题');
        const isCollapsed = collapsedIds.has(n.id);
        out.push({
          id: n.id,
          text: (n.icon ? `${n.icon} ` : '') + text,
          depth,
          hasChildren: n.children.length > 0,
          isCollapsed,
        });
        if (!isCollapsed && n.children.length > 0) {
          walk(n.children, depth + 1);
        }
      }
    };
    walk(nodes, 0);
    return out;
  }, [nodes, collapsedIds]);

  const openPanel = () => {
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    setHovered(true);
  };

  const scheduleClose = () => {
    if (pinned) return;
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setHovered(false), 180);
  };

  if (nodes.length === 0) return null;

  const drawerContent = (
    <div
      className={`toc-drawer ${pinned ? 'pinned' : ''}`}
      data-testid="toc-drawer"
      onMouseEnter={openPanel}
      onMouseLeave={scheduleClose}
    >
      <div className="toc-header">
        <button
          type="button"
          className="icon-btn sm"
          title={allTocCollapsed ? '展开全部目录' : '折叠全部目录'}
          aria-label={allTocCollapsed ? '展开全部目录' : '折叠全部目录'}
          data-testid="toc-collapse-all"
          onClick={toggleAllToc}
        >
          {allTocCollapsed ? <ChevronsUpDown size={15} /> : <ChevronsDownUp size={15} />}
        </button>
        <button
          type="button"
          className={`icon-btn sm ${pinned ? 'active' : ''}`}
          title={pinned ? '取消固定目录' : '固定目录'}
          aria-label={pinned ? '取消固定目录' : '固定目录'}
          data-testid="toc-pin-btn"
          onClick={onTogglePin}
        >
          {pinned ? <PinOff size={15} /> : <Pin size={15} />}
        </button>
      </div>
      <div className="toc-list">
        {tocItems.map((item) => {
          const isActive = item.id === activeNodeId;
          return (
            <div
              key={item.id}
              className={`toc-item-row ${isActive ? 'active' : ''}`}
              data-testid="toc-item"
              data-node-id={item.id}
              style={{ paddingLeft: 6 + Math.min(item.depth, 5) * 14 }}
              title={item.text}
              onClick={() => onJumpToNode(item.id)}
            >
              {item.hasChildren ? (
                <button
                  type="button"
                  className="icon-btn sm"
                  style={{ width: 16, height: 16 }}
                  aria-label={item.isCollapsed ? '展开目录分支' : '折叠目录分支'}
                  onClick={(e) => toggleSingleToc(item.id, e)}
                >
                  {item.isCollapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
                </button>
              ) : (
                <span style={{ width: 16, flexShrink: 0 }} />
              )}
              <span className="toc-item-text">{item.text}</span>
            </div>
          );
        })}
      </div>
    </div>
  );

  // When pinned, render as docked panel inside flex workspace
  if (pinned) {
    return drawerContent;
  }

  return (
    <div className="toc-host" aria-label="文档目录">
      {hovered ? (
        drawerContent
      ) : (
        <div
          className="toc-dashes"
          data-testid="toc-dashes"
          onMouseEnter={openPanel}
          onClick={openPanel}
          title="悬停或点击展开文档目录"
        >
          {tocItems.slice(0, 28).map((item) => {
            const w = item.depth === 0 ? 18 : item.depth === 1 ? 13 : 9;
            return (
              <span
                key={item.id}
                className={`toc-dash ${item.id === activeNodeId ? 'active' : ''}`}
                style={{ width: w }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
