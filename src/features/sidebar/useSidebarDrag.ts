import { useCallback, useState } from 'react';

/** Drag docs onto folders / root / trash targets. */
export function useSidebarDrag(onMoveDocToFolder: (docId: string, folderId: string | null) => void) {
  const [draggingDocId, setDraggingDocId] = useState<string | null>(null);
  const [dropFolderTarget, setDropFolderTarget] = useState<string | 'ROOT' | null>(null);

  const startDocDrag = useCallback((docId: string) => setDraggingDocId(docId), []);
  const endDocDrag = useCallback(() => {
    setDraggingDocId(null);
    setDropFolderTarget(null);
  }, []);
  const dragOverFolder = useCallback(
    (target: string | 'ROOT') => {
      if (!draggingDocId) return;
      setDropFolderTarget(target);
    },
    [draggingDocId]
  );
  const dropOnFolder = useCallback(
    (target: string | 'ROOT') => {
      if (draggingDocId) onMoveDocToFolder(draggingDocId, target === 'ROOT' ? null : target);
      endDocDrag();
    },
    [draggingDocId, endDocDrag, onMoveDocToFolder]
  );

  return {
    draggingDocId,
    dropFolderTarget,
    startDocDrag,
    endDocDrag,
    dragOverFolder,
    dropOnFolder,
    setDropFolderTarget,
  };
}
