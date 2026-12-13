import DOMPurify from 'dompurify';
import type { FormatBrush, OutlineNode } from '../types';

// Exact 6 Mubu Text Colors (verified from Mubu shortcuts & Mindmap dock)
export const TEXT_COLORS = [
  { key: 'red', label: '红色 (⌥+R)', color: '#ef042a', swatch: '#ef042a' },
  { key: 'orange', label: '黄色 (⌥+Y)', color: '#df8400', swatch: '#df8400' },
  { key: 'green', label: '绿色 (⌥+G)', color: '#4eb434', swatch: '#4eb434' },
  { key: 'blue', label: '蓝色 (⌥+B)', color: '#0091ff', swatch: '#0091ff' },
  { key: 'purple', label: '紫色 (⌥+P)', color: '#7a5fff', swatch: '#7a5fff' },
  { key: 'default', label: '默认 (⌥+D)', color: 'inherit', swatch: '#5f6368' },
] as const;

// Exact 7 Mubu Highlight Colors (exact RGBA verified from live Mubu DOM!)
export const HIGHLIGHT_COLORS = [
  { key: 'yellow', label: '黄色 (⌘+⌥+Y)', bg: 'rgba(255, 255, 38, 0.6)', solid: '#e6de2c' },
  { key: 'red', label: '红色 (⌘+⌥+R)', bg: 'rgba(255, 140, 140, 0.6)', solid: '#f07c7c' },
  { key: 'gray', label: '灰色 (⌘+⌥+H)', bg: 'rgba(177, 182, 190, 0.6)', solid: '#9ea4ae' },
  { key: 'green', label: '绿色 (⌘+⌥+G)', bg: 'rgba(200, 255, 140, 0.6)', solid: '#8ad86a' },
  { key: 'blue', label: '蓝色 (⌘+⌥+B)', bg: 'rgba(140, 229, 255, 0.6)', solid: '#62c4e8' },
  { key: 'pink', label: '粉色 (⌘+⌥+P)', bg: 'rgba(243, 166, 255, 0.6)', solid: '#d988e8' },
  { key: 'cyan', label: '青色 (⌘+⌥+C)', bg: 'rgba(153, 255, 195, 0.6)', solid: '#64d99b' },
  { key: 'none', label: '清除荧光笔', bg: 'transparent', solid: 'transparent' },
] as const;

export const TOPIC_EMOJIS = [
  '❤️', '🧸', '🔥', '💡', '⚡', '🎯', '🚀', '📌',
  '✅', '⭐', '💎', '🎨', '🧠', '📚', '💻', '🛠️',
  '📝', '🔍', '🌱', '🎉', '⚠️', '❓', '💬', '🔗',
  '📊', '🧭', '🎬', '🎧', '☕', '🚲', '🌈', '🏆',
];

export function sanitizeInlineHtml(html: string): string {
  if (!html) return '';
  const cleaned = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['b', 'strong', 'i', 'em', 'u', 's', 'del', 'strike', 'code', 'mark', 'span', 'a', 'br'],
    ALLOWED_ATTR: ['class', 'href', 'target', 'rel', 'data-color', 'data-hl', 'data-cloze', 'title'],
  });
  return cleaned.replace(/^(<br\s*\/?>)+$/i, '');
}

export function escapeInlineText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function getSelectionInside(el: HTMLElement): Range | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  if (!el.contains(range.commonAncestorContainer)) return null;
  return range;
}

export function getCaretOffset(el: HTMLElement): number {
  const range = getSelectionInside(el);
  if (!range) return (el.textContent || '').length;
  const pre = document.createRange();
  pre.selectNodeContents(el);
  pre.setEnd(range.startContainer, range.startOffset);
  return pre.toString().length;
}

export function setCaretOffset(el: HTMLElement, offset: number): void {
  const sel = window.getSelection();
  if (!sel) return;
  const range = document.createRange();
  const totalLen = (el.textContent || '').length;
  const target = Math.max(0, Math.min(offset, totalLen));

  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let pos = 0;
  let node: Text | null = walker.nextNode() as Text | null;
  while (node) {
    const len = node.nodeValue?.length || 0;
    if (pos + len >= target) {
      range.setStart(node, target - pos);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
      return;
    }
    pos += len;
    node = walker.nextNode() as Text | null;
  }
  range.selectNodeContents(el);
  range.collapse(offset === 0);
  sel.removeAllRanges();
  sel.addRange(range);
}

export function splitHtmlAtCaret(el: HTMLElement): { before: string; after: string } {
  const range = getSelectionInside(el);
  if (!range) {
    return { before: sanitizeInlineHtml(el.innerHTML), after: '' };
  }
  const beforeRange = document.createRange();
  beforeRange.selectNodeContents(el);
  beforeRange.setEnd(range.startContainer, range.startOffset);

  const afterRange = document.createRange();
  afterRange.selectNodeContents(el);
  afterRange.setStart(range.endContainer, range.endOffset);

  const bWrap = document.createElement('div');
  bWrap.appendChild(beforeRange.cloneContents());
  const aWrap = document.createElement('div');
  aWrap.appendChild(afterRange.cloneContents());

  return {
    before: sanitizeInlineHtml(bWrap.innerHTML),
    after: sanitizeInlineHtml(aWrap.innerHTML),
  };
}

/**
 * Inserts sanitized inline HTML at the current caret/selection inside `el`
 * and positions the caret immediately after the inserted fragment.
 */
export function insertInlineHtmlAtCaret(el: HTMLElement, rawHtml: string): string {
  const clean = sanitizeInlineHtml(rawHtml);
  const sel = window.getSelection();
  let range = getSelectionInside(el);

  if (!range) {
    range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
  }

  range.deleteContents();

  const temp = document.createElement('div');
  temp.innerHTML = clean;
  const frag = document.createDocumentFragment();
  let lastInserted: Node | null = null;
  while (temp.firstChild) {
    lastInserted = frag.appendChild(temp.firstChild);
  }

  range.insertNode(frag);

  if (lastInserted && sel) {
    const after = document.createRange();
    after.setStartAfter(lastInserted);
    after.collapse(true);
    sel.removeAllRanges();
    sel.addRange(after);
  }

  return sanitizeInlineHtml(el.innerHTML);
}

function unwrapTag(container: HTMLElement, selector: string) {
  container.querySelectorAll(selector).forEach((el) => {
    const parent = el.parentNode;
    if (!parent) return;
    while (el.firstChild) parent.insertBefore(el.firstChild, el);
    parent.removeChild(el);
  });
}

function findAncestor(node: Node | null, root: HTMLElement, predicate: (el: HTMLElement) => boolean): HTMLElement | null {
  let cur: Node | null = node;
  while (cur && cur !== root) {
    if (cur.nodeType === Node.ELEMENT_NODE && predicate(cur as HTMLElement)) {
      return cur as HTMLElement;
    }
    cur = cur.parentNode;
  }
  return null;
}

export type InlineFormatAction =
  | { type: 'bold' }
  | { type: 'italic' }
  | { type: 'underline' }
  | { type: 'strike' }
  | { type: 'code' }
  | { type: 'cloze' }
  | { type: 'color'; key: string }
  | { type: 'highlight'; key: string }
  | { type: 'link'; url: string; label?: string }
  | { type: 'clear' };

export function applyInlineFormatToElement(
  el: HTMLElement,
  action: InlineFormatAction,
  savedRange?: Range | null
): string {
  const sel = window.getSelection();
  let range = savedRange && el.contains(savedRange.commonAncestorContainer) ? savedRange : getSelectionInside(el);

  let selectedWhole = false;
  if (!range || range.collapsed) {
    range = document.createRange();
    range.selectNodeContents(el);
    selectedWhole = true;
  }

  if (sel) {
    sel.removeAllRanges();
    sel.addRange(range);
  }

  if (action.type === 'bold' || action.type === 'italic' || action.type === 'underline' || action.type === 'strike') {
    const cmdMap = {
      bold: 'bold',
      italic: 'italic',
      underline: 'underline',
      strike: 'strikeThrough',
    };
    document.execCommand(cmdMap[action.type], false);
    const cleaned = sanitizeInlineHtml(el.innerHTML);
    if (selectedWhole) el.innerHTML = cleaned;
    return cleaned;
  }

  if (action.type === 'clear') {
    const frag = range.extractContents();
    const text = frag.textContent || '';
    const tn = document.createTextNode(text);
    range.insertNode(tn);
    const nextRange = document.createRange();
    nextRange.selectNodeContents(tn);
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(nextRange);
    }
    return sanitizeInlineHtml(el.innerHTML);
  }

  if (action.type === 'code') {
    const existing = findAncestor(range.commonAncestorContainer, el, (n) => n.tagName === 'CODE');
    if (existing) {
      const text = document.createTextNode(existing.textContent || '');
      existing.parentNode?.replaceChild(text, existing);
      const r = document.createRange();
      r.selectNodeContents(text);
      if (sel) { sel.removeAllRanges(); sel.addRange(r); }
    } else {
      const frag = range.extractContents();
      const code = document.createElement('code');
      code.className = 'inline-code';
      code.textContent = frag.textContent || '';
      range.insertNode(code);
      const r = document.createRange();
      r.selectNodeContents(code);
      if (sel) { sel.removeAllRanges(); sel.addRange(r); }
    }
    return sanitizeInlineHtml(el.innerHTML);
  }

  if (action.type === 'cloze') {
    const existing = findAncestor(range.commonAncestorContainer, el, (n) => n.dataset?.cloze === '1');
    if (existing) {
      const parent = existing.parentNode;
      if (parent) {
        const first = existing.firstChild;
        const last = existing.lastChild;
        while (existing.firstChild) parent.insertBefore(existing.firstChild, existing);
        parent.removeChild(existing);
        if (first && last && sel) {
          const r = document.createRange();
          r.setStartBefore(first);
          r.setEndAfter(last);
          sel.removeAllRanges();
          sel.addRange(r);
        }
      }
    } else {
      const frag = range.extractContents();
      const wrap = document.createElement('div');
      wrap.appendChild(frag);
      unwrapTag(wrap, 'span[data-cloze]');
      const span = document.createElement('span');
      span.className = 'cloze-mask';
      span.dataset.cloze = '1';
      span.title = '点击显示或隐藏挖空内容';
      while (wrap.firstChild) span.appendChild(wrap.firstChild);
      range.insertNode(span);
      const r = document.createRange();
      r.selectNodeContents(span);
      if (sel) { sel.removeAllRanges(); sel.addRange(r); }
    }
    return sanitizeInlineHtml(el.innerHTML);
  }

  if (action.type === 'highlight') {
    const existing = findAncestor(range.commonAncestorContainer, el, (n) => n.tagName === 'MARK');
    if (existing && (action.key === 'none' || existing.dataset.hl === action.key)) {
      const parent = existing.parentNode;
      if (parent) {
        const first = existing.firstChild;
        const last = existing.lastChild;
        while (existing.firstChild) parent.insertBefore(existing.firstChild, existing);
        parent.removeChild(existing);
        if (first && last && sel) {
          const r = document.createRange();
          r.setStartBefore(first);
          r.setEndAfter(last);
          sel.removeAllRanges();
          sel.addRange(r);
        }
      }
    } else if (action.key === 'none') {
      const frag = range.extractContents();
      const wrap = document.createElement('div');
      wrap.appendChild(frag);
      unwrapTag(wrap, 'mark');
      while (wrap.lastChild) range.insertNode(wrap.lastChild);
    } else {
      const frag = range.extractContents();
      const wrap = document.createElement('div');
      wrap.appendChild(frag);
      unwrapTag(wrap, 'mark');
      const mark = document.createElement('mark');
      mark.className = `hl-${action.key}`;
      mark.dataset.hl = action.key;
      while (wrap.firstChild) mark.appendChild(wrap.firstChild);
      range.insertNode(mark);
      const r = document.createRange();
      r.selectNodeContents(mark);
      if (sel) { sel.removeAllRanges(); sel.addRange(r); }
    }
    return sanitizeInlineHtml(el.innerHTML);
  }

  if (action.type === 'color') {
    const existing = findAncestor(range.commonAncestorContainer, el, (n) => n.tagName === 'SPAN' && Boolean(n.dataset.color));
    if (existing && (action.key === 'default' || existing.dataset.color === action.key)) {
      const parent = existing.parentNode;
      if (parent) {
        const first = existing.firstChild;
        const last = existing.lastChild;
        while (existing.firstChild) parent.insertBefore(existing.firstChild, existing);
        parent.removeChild(existing);
        if (first && last && sel) {
          const r = document.createRange();
          r.setStartBefore(first);
          r.setEndAfter(last);
          sel.removeAllRanges();
          sel.addRange(r);
        }
      }
    } else if (action.key !== 'default') {
      const frag = range.extractContents();
      const wrap = document.createElement('div');
      wrap.appendChild(frag);
      unwrapTag(wrap, 'span[data-color]');
      const span = document.createElement('span');
      span.className = `tc-${action.key}`;
      span.dataset.color = action.key;
      while (wrap.firstChild) span.appendChild(wrap.firstChild);
      range.insertNode(span);
      const r = document.createRange();
      r.selectNodeContents(span);
      if (sel) { sel.removeAllRanges(); sel.addRange(r); }
    }
    return sanitizeInlineHtml(el.innerHTML);
  }

  if (action.type === 'link') {
    const cleanUrl = /^https?:\/\//i.test(action.url) || action.url.startsWith('#') || action.url.startsWith('mailto:')
      ? action.url
      : `https://${action.url}`;
    const frag = range.extractContents();
    const labelText = action.label?.trim() || frag.textContent?.trim() || cleanUrl;
    const a = document.createElement('a');
    a.href = cleanUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = labelText;
    range.insertNode(a);
    const r = document.createRange();
    r.selectNodeContents(a);
    if (sel) { sel.removeAllRanges(); sel.addRange(r); }
    return sanitizeInlineHtml(el.innerHTML);
  }

  return sanitizeInlineHtml(el.innerHTML);
}

export function applyWholeNodeFormat(html: string, action: InlineFormatAction): string {
  const div = document.createElement('div');
  div.innerHTML = sanitizeInlineHtml(html);
  if (!div.textContent) return html;

  if (action.type === 'clear') {
    return escapeInlineText(div.textContent || '');
  }
  if (action.type === 'color') {
    unwrapTag(div, 'span[data-color]');
    if (action.key === 'default') return sanitizeInlineHtml(div.innerHTML);
    return sanitizeInlineHtml(`<span class="tc-${action.key}" data-color="${action.key}">${div.innerHTML}</span>`);
  }
  if (action.type === 'highlight') {
    unwrapTag(div, 'mark');
    if (action.key === 'none') return sanitizeInlineHtml(div.innerHTML);
    return sanitizeInlineHtml(`<mark class="hl-${action.key}" data-hl="${action.key}">${div.innerHTML}</mark>`);
  }
  if (action.type === 'bold') {
    if (div.querySelector('b, strong')) {
      unwrapTag(div, 'b, strong');
      return sanitizeInlineHtml(div.innerHTML);
    }
    return sanitizeInlineHtml(`<b>${div.innerHTML}</b>`);
  }
  if (action.type === 'italic') {
    if (div.querySelector('i, em')) {
      unwrapTag(div, 'i, em');
      return sanitizeInlineHtml(div.innerHTML);
    }
    return sanitizeInlineHtml(`<i>${div.innerHTML}</i>`);
  }
  if (action.type === 'underline') {
    if (div.querySelector('u')) {
      unwrapTag(div, 'u');
      return sanitizeInlineHtml(div.innerHTML);
    }
    return sanitizeInlineHtml(`<u>${div.innerHTML}</u>`);
  }
  if (action.type === 'strike') {
    if (div.querySelector('s, del, strike')) {
      unwrapTag(div, 's, del, strike');
      return sanitizeInlineHtml(div.innerHTML);
    }
    return sanitizeInlineHtml(`<s>${div.innerHTML}</s>`);
  }
  if (action.type === 'code') {
    if (div.querySelector('code')) {
      unwrapTag(div, 'code');
      return sanitizeInlineHtml(div.innerHTML);
    }
    return sanitizeInlineHtml(`<code class="inline-code">${escapeInlineText(div.textContent || '')}</code>`);
  }
  if (action.type === 'cloze') {
    if (div.querySelector('span[data-cloze]')) {
      unwrapTag(div, 'span[data-cloze]');
      return sanitizeInlineHtml(div.innerHTML);
    }
    return sanitizeInlineHtml(`<span class="cloze-mask" data-cloze="1" title="点击显示或隐藏挖空内容">${div.innerHTML}</span>`);
  }
  if (action.type === 'link') {
    const cleanUrl = /^https?:\/\//i.test(action.url) || action.url.startsWith('#') || action.url.startsWith('mailto:')
      ? action.url
      : `https://${action.url}`;
    const labelText = action.label?.trim() || div.textContent?.trim() || cleanUrl;
    return sanitizeInlineHtml(`<a href="${cleanUrl}" target="_blank" rel="noopener noreferrer">${escapeInlineText(labelText)}</a>`);
  }
  return html;
}

export function extractNodeFormatBrush(node: OutlineNode, continuous = false): FormatBrush {
  const div = document.createElement('div');
  div.innerHTML = sanitizeInlineHtml(node.html);
  const colorEl = div.querySelector<HTMLElement>('span[data-color]');
  const hlEl = div.querySelector<HTMLElement>('mark[data-hl]');
  return {
    bold: Boolean(div.querySelector('b, strong')),
    italic: Boolean(div.querySelector('i, em')),
    underline: Boolean(div.querySelector('u')),
    strike: Boolean(div.querySelector('s, del, strike')),
    color: colorEl?.dataset.color || null,
    highlight: hlEl?.dataset.hl || null,
    heading: node.heading || 0,
    continuous,
  };
}

export function applyFormatBrushToNode(node: OutlineNode, brush: FormatBrush): Partial<OutlineNode> {
  let html = applyWholeNodeFormat(node.html, { type: 'clear' });
  if (brush.bold) html = applyWholeNodeFormat(html, { type: 'bold' });
  if (brush.italic) html = applyWholeNodeFormat(html, { type: 'italic' });
  if (brush.underline) html = applyWholeNodeFormat(html, { type: 'underline' });
  if (brush.strike) html = applyWholeNodeFormat(html, { type: 'strike' });
  if (brush.color) html = applyWholeNodeFormat(html, { type: 'color', key: brush.color });
  if (brush.highlight) html = applyWholeNodeFormat(html, { type: 'highlight', key: brush.highlight });
  return { html, heading: brush.heading };
}

export function inspectSelectionFormats(el: HTMLElement): {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  code: boolean;
  cloze: boolean;
  highlight: string | null;
  color: string | null;
  link: string | null;
} {
  const range = getSelectionInside(el);
  const anchor = range?.commonAncestorContainer || null;
  const codeEl = findAncestor(anchor, el, (n) => n.tagName === 'CODE');
  const clozeEl = findAncestor(anchor, el, (n) => n.dataset?.cloze === '1');
  const markEl = findAncestor(anchor, el, (n) => n.tagName === 'MARK');
  const colorEl = findAncestor(anchor, el, (n) => n.tagName === 'SPAN' && Boolean(n.dataset.color));
  const linkEl = findAncestor(anchor, el, (n) => n.tagName === 'A') as HTMLAnchorElement | null;
  return {
    bold: document.queryCommandState('bold'),
    italic: document.queryCommandState('italic'),
    underline: document.queryCommandState('underline'),
    strike: document.queryCommandState('strikeThrough'),
    code: Boolean(codeEl),
    cloze: Boolean(clozeEl),
    highlight: markEl?.dataset.hl || null,
    color: colorEl?.dataset.color || null,
    link: linkEl?.getAttribute('href') || null,
  };
}

export function tryMarkdownShortcut(
  html: string
): { html?: string; heading?: 1 | 2 | 3; checked?: false } | null {
  const div = document.createElement('div');
  div.innerHTML = html;
  const text = (div.textContent || '').replace(/\u00A0/g, ' ');

  if (/^###\s/.test(text)) {
    return { heading: 3, html: sanitizeInlineHtml(html.replace(/^###(\s|&nbsp;)/, '')) };
  }
  if (/^##\s/.test(text)) {
    return { heading: 2, html: sanitizeInlineHtml(html.replace(/^##(\s|&nbsp;)/, '')) };
  }
  if (/^#\s/.test(text)) {
    return { heading: 1, html: sanitizeInlineHtml(html.replace(/^#(\s|&nbsp;)/, '')) };
  }
  if (/^(\[\]|\[ \]|-\s\[\s?\])\s/.test(text)) {
    return { checked: false, html: sanitizeInlineHtml(html.replace(/^(\[\]|\[ \]|-\s\[\s?\])(\s|&nbsp;)/, '')) };
  }
  if (/\*\*([^*\n]+)\*\*(?:\s|&nbsp;)$/.test(html)) {
    return {
      html: sanitizeInlineHtml(html.replace(/\*\*([^*\n]+)\*\*(?:\s|&nbsp;)$/, '<b>$1</b>&nbsp;')),
    };
  }
  if (/~~([^~\n]+)~~(?:\s|&nbsp;)$/.test(html)) {
    return {
      html: sanitizeInlineHtml(html.replace(/~~([^~\n]+)~~(?:\s|&nbsp;)$/, '<s>$1</s>&nbsp;')),
    };
  }
  if (/`([^`\n]+)`(?:\s|&nbsp;)$/.test(html)) {
    return {
      html: sanitizeInlineHtml(html.replace(/`([^`\n]+)`(?:\s|&nbsp;)$/, '<code class="inline-code">$1</code>&nbsp;')),
    };
  }
  return null;
}

export function highlightSearchInHtml(html: string, query: string): string {
  if (!query.trim()) return html;
  const div = document.createElement('div');
  div.innerHTML = html;
  const lowerQ = query.trim().toLowerCase();
  const walker = document.createTreeWalker(div, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  let cur: Node | null = walker.nextNode();
  while (cur) {
    textNodes.push(cur as Text);
    cur = walker.nextNode();
  }
  for (const tn of textNodes) {
    const val = tn.nodeValue || '';
    const lowerVal = val.toLowerCase();
    let idx = lowerVal.indexOf(lowerQ);
    if (idx === -1) continue;
    const frag = document.createDocumentFragment();
    let last = 0;
    while (idx !== -1) {
      if (idx > last) frag.appendChild(document.createTextNode(val.slice(last, idx)));
      const span = document.createElement('span');
      span.className = 'search-hit';
      span.textContent = val.slice(idx, idx + query.trim().length);
      frag.appendChild(span);
      last = idx + query.trim().length;
      idx = lowerVal.indexOf(lowerQ, last);
    }
    if (last < val.length) frag.appendChild(document.createTextNode(val.slice(last)));
    tn.parentNode?.replaceChild(frag, tn);
  }
  return div.innerHTML;
}
