import React, { useLayoutEffect, useRef } from 'react';

/* ---------- Auto-resizing Note Textarea ---------- */
export const AutoResizeTextarea = React.forwardRef<
  HTMLTextAreaElement,
  {
    value: string;
    placeholder: string;
    onChange: (val: string) => void;
    onBlur: () => void;
    onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  }
>(({ value, placeholder, onChange, onBlur, onKeyDown }, ref) => {
  const innerRef = useRef<HTMLTextAreaElement | null>(null);

  useLayoutEffect(() => {
    const ta = innerRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.max(22, ta.scrollHeight)}px`;
  }, [value]);

  return (
    <textarea
      ref={(el) => {
        innerRef.current = el;
        if (typeof ref === 'function') ref(el);
        else if (ref) ref.current = el;
      }}
      rows={1}
      className="node-note-input"
      data-testid="node-note-input"
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
    />
  );
});
AutoResizeTextarea.displayName = 'AutoResizeTextarea';
