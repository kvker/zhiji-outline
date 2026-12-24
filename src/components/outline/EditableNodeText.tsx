import React, { useLayoutEffect, useRef } from 'react';
import type { OutlineNode } from '../../types';
import { highlightSearchInHtml } from '../../utils/richText';

/* ---------- Stable ContentEditable Component (No Caret Jump!) ---------- */
interface EditableNodeTextProps {
  node: OutlineNode;
  renderEpoch: number;
  findQuery: string;
  placeholder: string;
  registerRef: (el: HTMLDivElement | null) => void;
  onFocus: () => void;
  onInput: (el: HTMLDivElement) => void;
  onCompositionStart: () => void;
  onCompositionEnd: (el: HTMLDivElement) => void;
  onPaste: (e: React.ClipboardEvent<HTMLDivElement>) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>, el: HTMLDivElement) => void;
}

export const EditableNodeText: React.FC<EditableNodeTextProps> = ({
  node,
  renderEpoch,
  findQuery,
  placeholder,
  registerRef,
  onFocus,
  onInput,
  onCompositionStart,
  onCompositionEnd,
  onPaste,
  onKeyDown,
}) => {
  const localRef = useRef<HTMLDivElement | null>(null);
  const lastEpochRef = useRef<number>(-1);
  const lastFindRef = useRef<string>('');

  const displayHtml = findQuery.trim()
    ? highlightSearchInHtml(node.html, findQuery)
    : node.html;

  useLayoutEffect(() => {
    const el = localRef.current;
    if (!el) return;
    const isFocused = document.activeElement === el;
    const epochChanged = lastEpochRef.current !== renderEpoch;
    const findChanged = lastFindRef.current !== findQuery;
    if (!isFocused || epochChanged || findChanged) {
      if (el.innerHTML !== displayHtml) {
        el.innerHTML = displayHtml;
      }
      lastEpochRef.current = renderEpoch;
      lastFindRef.current = findQuery;
    }
  }, [displayHtml, renderEpoch, findQuery]);

  const headingCls = node.heading ? `h${node.heading}` : '';

  return (
    <div
      ref={(el) => {
        localRef.current = el;
        registerRef(el);
      }}
      className={`node-editor ${headingCls}`}
      contentEditable
      suppressContentEditableWarning
      spellCheck={false}
      data-placeholder={placeholder}
      data-testid="node-editor"
      onFocus={onFocus}
      onCompositionStart={onCompositionStart}
      onCompositionEnd={(e) => onCompositionEnd(e.currentTarget)}
      onInput={(e) => onInput(e.currentTarget)}
      onPaste={onPaste}
      onKeyDown={(e) => onKeyDown(e, e.currentTarget)}
      onClick={(e) => {
        const clozeEl = (e.target as HTMLElement).closest('.cloze-mask') as HTMLElement | null;
        if (clozeEl) {
          clozeEl.classList.toggle('cloze-revealed');
          return;
        }
        const anchor = (e.target as HTMLElement).closest('a');
        if (anchor && (e.metaKey || e.ctrlKey)) {
          window.open(anchor.href, '_blank', 'noopener,noreferrer');
        }
      }}
    />
  );
};
