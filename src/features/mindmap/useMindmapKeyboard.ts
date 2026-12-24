import { useEffect } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { FormatBrush, OutlineNode } from '../../types';
import type { InlineFormatAction } from '../../utils/richText';
import { applyFormatBrushToNode } from '../../utils/richText';

export interface MindmapKeyboardParams {
  editingId: string | null;
  noteModalNodeId: string | null;
  tableModalNodeId: string | null;
  editingConnId: string | null;
  editingSummaryId: string | null;
  connectingFromId: string | null;
  contextMenu: { x: number; y: number; nodeId: string } | null;
  formatBrush: FormatBrush | null;
  selectedId: string;
  selectedNode: OutlineNode | null;
  drilledId: string | null;
  setConnectingFromId: Dispatch<SetStateAction<string | null>>;
  setContextMenu: Dispatch<SetStateAction<{ x: number; y: number; nodeId: string } | null>>;
  setScale: Dispatch<SetStateAction<number>>;
  setSelectedId: (id: string) => void;
  setEditingId: Dispatch<SetStateAction<string | null>>;
  setEditDraft: Dispatch<SetStateAction<string>>;
  setNoteModalNodeId: Dispatch<SetStateAction<string | null>>;
  setNoteDraft: Dispatch<SetStateAction<string>>;
  onSetFormatBrush: (brush: FormatBrush | null) => void;
  onInsertParent: (nodeId: string) => string | null;
  onAddChild: (parentId: string | null) => string;
  onAddSibling: (nodeId: string) => string;
  onDeleteNode: (nodeId: string) => void;
  onTriggerImagePicker: (nodeId: string) => void;
  startEditing: (id: string) => void;
  handleCopySelected: (targetId?: string) => void;
  handleCutSelected: (targetId?: string) => void;
  onDuplicateNode: (nodeId: string) => string | null;
  onToggleSiblingsCollapsed: (nodeId: string) => void;
  onPatchNode: (nodeId: string, patch: Partial<OutlineNode>, recordUndo?: boolean) => void;
  onDrillInto: (nodeId: string | null) => void;
  applyFormatToSelected: (action: InlineFormatAction) => void;
  handleToggleFormatBrush: (continuous: boolean) => void;
  handleToggleTable: () => void;
  centerView: (fit?: boolean) => void;
}

/** Global mindmap keyboard shortcuts (navigation, insert, format, zoom). */
export function useMindmapKeyboard(params: MindmapKeyboardParams): void {
  const {
    editingId,
    noteModalNodeId,
    tableModalNodeId,
    editingConnId,
    editingSummaryId,
    connectingFromId,
    contextMenu,
    formatBrush,
    selectedId,
    selectedNode,
    drilledId,
    setConnectingFromId,
    setContextMenu,
    setScale,
    setSelectedId,
    setEditingId,
    setEditDraft,
    setNoteModalNodeId,
    setNoteDraft,
    onSetFormatBrush,
    onInsertParent,
    onAddChild,
    onAddSibling,
    onDeleteNode,
    onTriggerImagePicker,
    startEditing,
    handleCopySelected,
    handleCutSelected,
    onDuplicateNode,
    onToggleSiblingsCollapsed,
    onPatchNode,
    onDrillInto,
    applyFormatToSelected,
    handleToggleFormatBrush,
    handleToggleTable,
    centerView,
  } = params;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (editingId || noteModalNodeId || tableModalNodeId || editingConnId || editingSummaryId) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const meta = e.metaKey || e.ctrlKey;

      if (e.key === 'Escape') {
        if (connectingFromId) setConnectingFromId(null);
        if (formatBrush) onSetFormatBrush(null);
        if (contextMenu) setContextMenu(null);
        return;
      }

      if (meta && !e.altKey && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        setScale((s) => Math.min(2.5, +(s + 0.1).toFixed(2)));
        return;
      }
      if (meta && !e.altKey && e.key === '-') {
        e.preventDefault();
        setScale((s) => Math.max(0.3, +(s - 0.1).toFixed(2)));
        return;
      }
      if (meta && !e.altKey && e.key === '0') {
        e.preventDefault();
        centerView(false);
        return;
      }

      if (e.key === 'Tab' && e.shiftKey && selectedId !== 'ROOT') {
        e.preventDefault();
        const newParentId = onInsertParent(selectedId);
        if (newParentId) {
          setSelectedId(newParentId);
          setEditingId(newParentId);
          setEditDraft('');
        }
        return;
      }
      if (e.key === 'Tab' && !e.shiftKey) {
        e.preventDefault();
        const newId = onAddChild(selectedId === 'ROOT' ? drilledId : selectedId);
        setSelectedId(newId);
        setEditingId(newId);
        setEditDraft('');
        return;
      }
      if (e.key === 'Enter' && e.shiftKey && selectedNode) {
        e.preventDefault();
        setNoteModalNodeId(selectedNode.id);
        setNoteDraft(selectedNode.note || '');
        return;
      }
      if (e.key === 'Enter' && e.altKey && selectedNode) {
        e.preventDefault();
        onTriggerImagePicker(selectedNode.id);
        return;
      }
      if (e.key === 'Enter' && !meta && selectedId !== 'ROOT') {
        e.preventDefault();
        const newId = onAddSibling(selectedId);
        setSelectedId(newId);
        setEditingId(newId);
        setEditDraft('');
        return;
      }
      if ((e.key === 'Backspace' || e.key === 'Delete') && selectedId !== 'ROOT') {
        e.preventDefault();
        onDeleteNode(selectedId);
        setSelectedId('ROOT');
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        startEditing(selectedId);
        return;
      }

      if (meta && !e.shiftKey && e.key.toLowerCase() === 'c' && selectedId !== 'ROOT') {
        e.preventDefault();
        handleCopySelected();
        return;
      }
      if (meta && !e.shiftKey && e.key.toLowerCase() === 'x' && selectedId !== 'ROOT') {
        e.preventDefault();
        handleCutSelected();
        return;
      }
      if (meta && !e.shiftKey && e.key.toLowerCase() === 'd' && selectedId !== 'ROOT') {
        e.preventDefault();
        const dupId = onDuplicateNode(selectedId);
        if (dupId) setSelectedId(dupId);
        return;
      }

      if (meta && e.key === '.' && selectedNode) {
        e.preventDefault();
        if (e.shiftKey) {
          onToggleSiblingsCollapsed(selectedNode.id);
        } else if (selectedNode.children.length > 0) {
          onPatchNode(selectedNode.id, { collapsed: !selectedNode.collapsed }, false);
        }
        return;
      }

      if (meta && e.key === ']' && selectedId !== 'ROOT') {
        e.preventDefault();
        onDrillInto(selectedId);
        return;
      }
      if (meta && e.key === '[' && drilledId) {
        e.preventDefault();
        onDrillInto(null);
        return;
      }

      if (selectedNode) {
        const low = e.key.toLowerCase();
        if (meta && !e.shiftKey && !e.altKey && ['b', 'i', 'u'].includes(low)) {
          e.preventDefault();
          const map = { b: 'bold', i: 'italic', u: 'underline' } as const;
          applyFormatToSelected({ type: map[low as 'b' | 'i' | 'u'] });
          return;
        }
        if (meta && e.shiftKey && low === 'l') {
          e.preventDefault();
          onPatchNode(
            selectedNode.id,
            { checked: selectedNode.checked === null || selectedNode.checked === undefined ? false : null },
            true
          );
          return;
        }
        if (meta && e.shiftKey && low === 'k') {
          e.preventDefault();
          onPatchNode(selectedNode.id, { checked: !selectedNode.checked }, true);
          return;
        }
        if (meta && e.shiftKey && low === 'x') {
          e.preventDefault();
          applyFormatToSelected({ type: 'cloze' });
          return;
        }
        if (meta && e.shiftKey && low === 'c') {
          e.preventDefault();
          handleToggleFormatBrush(false);
          return;
        }
        if (meta && e.shiftKey && low === 'v' && formatBrush) {
          e.preventDefault();
          onPatchNode(selectedNode.id, applyFormatBrushToNode(selectedNode, formatBrush), true);
          if (!formatBrush.continuous) onSetFormatBrush(null);
          return;
        }
        if (meta && e.altKey && low === 't') {
          e.preventDefault();
          handleToggleTable();
          return;
        }
        if (e.altKey && !meta && low === 'l') {
          e.preventDefault();
          applyFormatToSelected({ type: 'code' });
          return;
        }
        if (meta && e.altKey) {
          const hlMap: Record<string, string> = {
            y: 'yellow', r: 'red', h: 'gray', g: 'green', b: 'blue', p: 'pink', c: 'cyan',
          };
          if (hlMap[low]) {
            e.preventDefault();
            applyFormatToSelected({ type: 'highlight', key: hlMap[low] });
            return;
          }
        }
        if (e.altKey && !meta && !e.shiftKey) {
          const tcMap: Record<string, string> = {
            r: 'red', y: 'orange', g: 'green', b: 'blue', p: 'purple', d: 'default',
          };
          if (tcMap[low]) {
            e.preventDefault();
            applyFormatToSelected({ type: 'color', key: tcMap[low] });
            return;
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    editingId, noteModalNodeId, tableModalNodeId, editingConnId, editingSummaryId,
    connectingFromId, contextMenu, formatBrush, selectedId, selectedNode, drilledId,
    setConnectingFromId, setContextMenu, setScale, setSelectedId, setEditingId, setEditDraft,
    setNoteModalNodeId, setNoteDraft, onSetFormatBrush, onInsertParent, onAddChild, onAddSibling,
    onDeleteNode, onTriggerImagePicker, startEditing, handleCopySelected, handleCutSelected,
    onDuplicateNode, onToggleSiblingsCollapsed, onPatchNode, onDrillInto, applyFormatToSelected,
    handleToggleFormatBrush, handleToggleTable, centerView,
  ]);
}
