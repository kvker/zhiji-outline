import { useEffect } from 'react';
import type { Dispatch, RefObject, SetStateAction } from 'react';
import { setCaretOffset } from '../../utils/richText';

export interface FocusRequest {
  nodeId: string;
  field?: 'text' | 'note';
  offset?: number;
  seq: number;
}

export interface OutlineFocusRequestParams {
  focusRequest: FocusRequest | null;
  editorRefs: RefObject<Map<string, HTMLDivElement>>;
  noteRefs: RefObject<Map<string, HTMLTextAreaElement>>;
  setEditingNoteIds: Dispatch<SetStateAction<Set<string>>>;
  setFocusedNodeId: (id: string) => void;
}

/** Focus the requested row/note after a render pass and restore caret offset. */
export function useOutlineFocusRequest({
  focusRequest,
  editorRefs,
  noteRefs,
  setEditingNoteIds,
  setFocusedNodeId,
}: OutlineFocusRequestParams): void {
  useEffect(() => {
    if (!focusRequest) return;
    const { nodeId, field = 'text', offset } = focusRequest;
    if (field === 'note') {
      setEditingNoteIds((prev) => new Set(prev).add(nodeId));
      requestAnimationFrame(() => {
        const ta = noteRefs.current?.get(nodeId);
        if (ta) {
          ta.focus();
          const len = ta.value.length;
          ta.setSelectionRange(len, len);
        }
      });
      return;
    }
    requestAnimationFrame(() => {
      const el = editorRefs.current?.get(nodeId);
      if (el) {
        el.focus();
        setFocusedNodeId(nodeId);
        setCaretOffset(el, offset === undefined ? (el.textContent || '').length : offset);
      }
    });
  }, [focusRequest, editorRefs, noteRefs, setEditingNoteIds, setFocusedNodeId]);
}
