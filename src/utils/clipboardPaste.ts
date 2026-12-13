import type { OutlineImage, OutlineNode } from '../types';
import { createNode, stripHtml, uid } from './tree';
import { escapeInlineText, sanitizeInlineHtml } from './richText';

export type ParsedPasteResult =
  | { kind: 'inline'; html: string }
  | {
      kind: 'nodes';
      nodes: OutlineNode[];
      source: 'mubu-json' | 'mubu-html' | 'html-list' | 'plain-tree';
    };

/* -------------------------------------------------------------------------- */
/*  Color & Highlight Normalization (Mubu classes + arbitrary RGB/hex colors) */
/* -------------------------------------------------------------------------- */

const TEXT_COLOR_PALETTE: Array<{ key: string; rgb: [number, number, number] }> = [
  { key: 'red', rgb: [239, 4, 42] },
  { key: 'orange', rgb: [223, 132, 0] },
  { key: 'green', rgb: [78, 180, 52] },
  { key: 'blue', rgb: [0, 145, 255] },
  { key: 'purple', rgb: [122, 95, 255] },
];

const HIGHLIGHT_PALETTE: Array<{ key: string; rgb: [number, number, number] }> = [
  { key: 'yellow', rgb: [255, 255, 38] },
  { key: 'red', rgb: [255, 140, 140] },
  { key: 'gray', rgb: [177, 182, 190] },
  { key: 'green', rgb: [200, 255, 140] },
  { key: 'blue', rgb: [140, 229, 255] },
  { key: 'pink', rgb: [243, 166, 255] },
  { key: 'cyan', rgb: [153, 255, 195] },
];

function parseCssColorToRgb(raw: string): { r: number; g: number; b: number; a: number } | null {
  const s = raw.trim().toLowerCase();
  if (!s || s === 'transparent' || s === 'inherit' || s === 'initial' || s === 'none') return null;

  const rgbaMatch = s.match(
    /^rgba?\(\s*(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)(?:\s*[,/]\s*(\d+(?:\.\d+)?))?\s*\)$/
  );
  if (rgbaMatch) {
    return {
      r: Number(rgbaMatch[1]),
      g: Number(rgbaMatch[2]),
      b: Number(rgbaMatch[3]),
      a: rgbaMatch[4] !== undefined ? Number(rgbaMatch[4]) : 1,
    };
  }

  const hexMatch = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hexMatch) {
    const h = hexMatch[1];
    if (h.length === 3) {
      return {
        r: parseInt(h[0] + h[0], 16),
        g: parseInt(h[1] + h[1], 16),
        b: parseInt(h[2] + h[2], 16),
        a: 1,
      };
    }
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: 1,
    };
  }

  return null;
}

function mapTextColorKey(raw: string): string | null {
  const low = raw.trim().toLowerCase();
  if (!low) return null;
  if (low.includes('red') || low === 'crimson') return 'red';
  if (low.includes('yellow') || low.includes('orange') || low.includes('amber')) return 'orange';
  if (low.includes('green') || low.includes('olive')) return 'green';
  if (low.includes('blue') || low.includes('azure')) return 'blue';
  if (low.includes('purple') || low.includes('violet')) return 'purple';

  const rgb = parseCssColorToRgb(low);
  if (!rgb || rgb.a < 0.1) return null;
  // Ignore near-black / near-white / neutral grays (default body text colors)
  const max = Math.max(rgb.r, rgb.g, rgb.b);
  const min = Math.min(rgb.r, rgb.g, rgb.b);
  if (max - min < 32) return null;

  let bestKey: string | null = null;
  let bestDist = Infinity;
  for (const p of TEXT_COLOR_PALETTE) {
    const d = Math.hypot(rgb.r - p.rgb[0], rgb.g - p.rgb[1], rgb.b - p.rgb[2]);
    if (d < bestDist) {
      bestDist = d;
      bestKey = p.key;
    }
  }
  return bestDist < 165 ? bestKey : null;
}

function mapHighlightKey(raw: string): string | null {
  const low = raw.trim().toLowerCase();
  if (!low || low === 'transparent' || low === 'none') return null;
  if (low.includes('yellow')) return 'yellow';
  if (low.includes('red')) return 'red';
  if (low.includes('grey') || low.includes('gray')) return 'gray';
  if (low.includes('olive') || low.includes('green')) return 'green';
  if (low.includes('blue')) return 'blue';
  if (low.includes('pink') || low.includes('purple')) return 'pink';
  if (low.includes('cyan') || low.includes('teal') || low.includes('mint')) return 'cyan';

  const rgb = parseCssColorToRgb(low);
  if (!rgb || rgb.a < 0.08) return null;
  // Ignore white / near-white / dark backgrounds that come from page themes
  if (rgb.r > 246 && rgb.g > 246 && rgb.b > 246) return null;
  if (rgb.r < 45 && rgb.g < 45 && rgb.b < 45) return null;

  let bestKey: string | null = null;
  let bestDist = Infinity;
  for (const p of HIGHLIGHT_PALETTE) {
    const d = Math.hypot(rgb.r - p.rgb[0], rgb.g - p.rgb[1], rgb.b - p.rgb[2]);
    if (d < bestDist) {
      bestDist = d;
      bestKey = p.key;
    }
  }
  return bestDist < 175 ? bestKey : null;
}

/* -------------------------------------------------------------------------- */
/*  Inline HTML / Mubu Segment Conversion -> Sanitized Zhiji Inline HTML      */
/* -------------------------------------------------------------------------- */

const URL_REGEX = /(https?:\/\/[^\s<>"'`\u3000]+)/g;

function linkifyText(text: string): string {
  if (!text) return '';
  let lastIndex = 0;
  let out = '';
  URL_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = URL_REGEX.exec(text)) !== null) {
    if (match.index > lastIndex) {
      out += escapeInlineText(text.slice(lastIndex, match.index));
    }
    // Trim trailing Chinese/English punctuation that shouldn't be inside the href
    let url = match[1];
    let trailing = '';
    while (/[.,;:!?)\]}，。；：！？）】》」』]$/.test(url)) {
      trailing = url.slice(-1) + trailing;
      url = url.slice(0, -1);
    }
    if (url.length > 8) {
      const safeUrl = url.replace(/"/g, '&quot;');
      out += `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${escapeInlineText(url)}</a>${escapeInlineText(trailing)}`;
    } else {
      out += escapeInlineText(match[1]);
    }
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    out += escapeInlineText(text.slice(lastIndex));
  }
  return out;
}

function isSafeHttpOrDataUrl(url: string): boolean {
  const t = url.trim();
  return /^https?:\/\//i.test(t) || /^data:image\/(png|jpeg|jpg|gif|webp|svg\+xml);base64,/i.test(t);
}

/**
 * Converts an arbitrary inline HTML DOM tree (from Mubu, Notion, Docs, web pages)
 * into Zhiji's exact inline HTML vocabulary (`<b>`, `<i>`, `<u>`, `<s>`, `<code class="inline-code">`,
 * `<mark class="hl-*">`, `<span class="tc-*">`, `<span class="cloze-mask" data-cloze="1">`, `<a>`).
 */
function convertInlineDomNode(node: Node, insideLink = false): string {
  if (node.nodeType === Node.TEXT_NODE) {
    const raw = (node.nodeValue || '').replace(/\u200B/g, '').replace(/\u00A0/g, ' ');
    return insideLink ? escapeInlineText(raw) : linkifyText(raw);
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';

  const el = node as HTMLElement;
  const tag = el.tagName.toUpperCase();

  // Skip non-content / hidden Mubu placeholders (e.g. task-date-container icon-placeholder)
  if (
    tag === 'SCRIPT' ||
    tag === 'STYLE' ||
    tag === 'META' ||
    tag === 'LINK' ||
    tag === 'INPUT' ||
    tag === 'SVG' ||
    tag === 'IMG' ||
    el.classList.contains('task-date-container') ||
    el.classList.contains('task-checkbox-container') ||
    el.classList.contains('icon-placeholder')
  ) {
    return '';
  }

  if (tag === 'BR') return ' ';

  const cls = typeof el.className === 'string' ? el.className : '';
  const style = el.style;
  const isLink = tag === 'A';
  let inner = Array.from(el.childNodes)
    .map((child) => convertInlineDomNode(child, insideLink || isLink))
    .join('');

  if (!inner) return '';

  // Inline code
  if (tag === 'CODE' || /\b(codespan|inline-code)\b/i.test(cls)) {
    const plain = (el.textContent || '').replace(/\u200B/g, '');
    return `<code class="inline-code">${escapeInlineText(plain)}</code>`;
  }

  // Cloze / mask
  if (el.dataset?.cloze === '1' || /\b(cloze-mask|cloze|mask-item|mubu-mask)\b/i.test(cls)) {
    inner = `<span class="cloze-mask" data-cloze="1" title="点击显示或隐藏挖空内容">${inner}</span>`;
  }

  // Link
  if (isLink) {
    const href = (el.getAttribute('href') || '').trim();
    if (/^(https?:\/\/|mailto:|#)/i.test(href)) {
      const safeHref = href.replace(/"/g, '&quot;');
      inner = `<a href="${safeHref}" target="_blank" rel="noopener noreferrer">${inner}</a>`;
    }
  }

  // Bold
  const fontWeight = style?.fontWeight || '';
  const isBold =
    tag === 'B' ||
    tag === 'STRONG' ||
    /\b(bold|rich-b|font-bold)\b/i.test(cls) ||
    fontWeight === 'bold' ||
    (Number(fontWeight) >= 600 && Number(fontWeight) <= 900);
  if (isBold) inner = `<b>${inner}</b>`;

  // Italic
  const isItalic =
    tag === 'I' ||
    tag === 'EM' ||
    /\b(italic|rich-i)\b/i.test(cls) ||
    style?.fontStyle === 'italic';
  if (isItalic) inner = `<i>${inner}</i>`;

  // Underline
  const textDeco = `${style?.textDecoration || ''} ${style?.textDecorationLine || ''}`.toLowerCase();
  const isUnderline =
    tag === 'U' ||
    /\b(underline|rich-u)\b/i.test(cls) ||
    textDeco.includes('underline');
  if (isUnderline) inner = `<u>${inner}</u>`;

  // Strikethrough
  const isStrike =
    tag === 'S' ||
    tag === 'DEL' ||
    tag === 'STRIKE' ||
    /\b(strikethrough|strike|line-through|rich-s)\b/i.test(cls) ||
    textDeco.includes('line-through');
  if (isStrike) inner = `<s>${inner}</s>`;

  // Text color (Mubu class `text-color-red/yellow/green/blue/purple`, Zhiji `tc-*`, or inline style)
  let colorKey: string | null = el.dataset?.color || null;
  if (!colorKey) {
    const mubuColorMatch = cls.match(/\b(?:text-color|tc)-([a-z]+)\b/i);
    if (mubuColorMatch) colorKey = mapTextColorKey(mubuColorMatch[1]);
  }
  if (!colorKey && style?.color) {
    colorKey = mapTextColorKey(style.color);
  }
  if (colorKey && colorKey !== 'default') {
    inner = `<span class="tc-${colorKey}" data-color="${colorKey}">${inner}</span>`;
  }

  // Highlight (Mubu class `highlight-yellow/red/grey/olive/blue/pink/cyan`, Zhiji `hl-*`, `<mark>`, or inline bg)
  let hlKey: string | null = el.dataset?.hl || null;
  if (!hlKey) {
    const mubuHlMatch = cls.match(/\b(?:highlight|hl|bg-color|background-color)-([a-z]+)\b/i);
    if (mubuHlMatch && mubuHlMatch[1].toLowerCase() !== 'search') {
      hlKey = mapHighlightKey(mubuHlMatch[1]);
    }
  }
  if (!hlKey && style?.backgroundColor) {
    hlKey = mapHighlightKey(style.backgroundColor);
  }
  if (!hlKey && tag === 'MARK') {
    hlKey = 'yellow';
  }
  if (hlKey && hlKey !== 'none') {
    inner = `<mark class="hl-${hlKey}" data-hl="${hlKey}">${inner}</mark>`;
  }

  return inner;
}

function convertHtmlStringToZhijiInline(rawHtml: string): string {
  if (!rawHtml) return '';
  const div = document.createElement('div');
  div.innerHTML = rawHtml;
  const converted = Array.from(div.childNodes)
    .map((c) => convertInlineDomNode(c, false))
    .join('');
  return sanitizeInlineHtml(converted).trim();
}

function convertHtmlStringToPlainNote(rawHtml: string): string {
  if (!rawHtml) return '';
  const div = document.createElement('div');
  div.innerHTML = rawHtml;
  const parts: string[] = [];
  const walk = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) {
      parts.push((n.nodeValue || '').replace(/\u200B/g, '').replace(/\u00A0/g, ' '));
      return;
    }
    if (n.nodeType !== Node.ELEMENT_NODE) return;
    const el = n as HTMLElement;
    const tag = el.tagName.toUpperCase();
    if (tag === 'BR') {
      parts.push('\n');
      return;
    }
    const isBlock = tag === 'DIV' || tag === 'P' || tag === 'LI';
    if (isBlock && parts.length > 0 && !parts[parts.length - 1].endsWith('\n')) {
      parts.push('\n');
    }
    for (const c of Array.from(el.childNodes)) walk(c);
    if (isBlock && !parts[parts.length - 1]?.endsWith('\n')) {
      parts.push('\n');
    }
  };
  walk(div);
  return parts.join('').replace(/\n{3,}/g, '\n\n').trim();
}

/* -------------------------------------------------------------------------- */
/*  Layer 1: Mubu Native `data-json` Parser (Outliner + Mindmap + Inline)     */
/* -------------------------------------------------------------------------- */

interface MubuTextSegment {
  type?: number;
  text?: string;
  link?: string;
  href?: string;
  url?: string;
  style?: Record<string, unknown>;
}

interface MubuRawNode {
  id?: string;
  text?: string | MubuTextSegment[];
  note?: string | MubuTextSegment[];
  heading?: number;
  collapsed?: boolean;
  finish?: boolean;
  finished?: boolean;
  taskStatus?: number; // 1 = unchecked todo, 2 = checked todo (verified from live Mubu!)
  checked?: boolean | null;
  icon?: string;
  emoji?: string;
  images?: Array<{ uri?: string; url?: string; src?: string; w?: number; width?: number; name?: string }>;
  children?: MubuRawNode[];
}

function mubuSegmentsToInlineHtml(segments: MubuTextSegment[]): string {
  const parts: string[] = [];
  for (const seg of segments) {
    if (!seg || typeof seg !== 'object') continue;
    const text = typeof seg.text === 'string' ? seg.text : '';
    if (!text) continue;
    const st = (seg.style || {}) as Record<string, unknown>;
    const href =
      (typeof seg.link === 'string' && seg.link) ||
      (typeof seg.href === 'string' && seg.href) ||
      (typeof seg.url === 'string' && seg.url) ||
      (typeof st.link === 'string' && st.link) ||
      (typeof st.href === 'string' && st.href) ||
      '';

    let html = href ? escapeInlineText(text) : linkifyText(text);

    if (st.code || st.codespan || seg.type === 4) {
      html = `<code class="inline-code">${escapeInlineText(text)}</code>`;
    } else {
      if (href && /^(https?:\/\/|mailto:|#)/i.test(href)) {
        html = `<a href="${href.replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer">${html}</a>`;
      }
      if (st.bold) html = `<b>${html}</b>`;
      if (st.italic) html = `<i>${html}</i>`;
      if (st.underline) html = `<u>${html}</u>`;
      if (st.strikethrough || st.strike) html = `<s>${html}</s>`;
      if (st.cloze || st.mask) {
        html = `<span class="cloze-mask" data-cloze="1" title="点击显示或隐藏挖空内容">${html}</span>`;
      }
      const rawColor = typeof st.color === 'string' ? st.color : typeof st.textColor === 'string' ? st.textColor : '';
      const colorKey = rawColor ? mapTextColorKey(rawColor) : null;
      if (colorKey && colorKey !== 'default') {
        html = `<span class="tc-${colorKey}" data-color="${colorKey}">${html}</span>`;
      }
      const rawHl =
        typeof st.highlight === 'string'
          ? st.highlight
          : typeof st.backgroundColor === 'string'
            ? st.backgroundColor
            : typeof st.bgColor === 'string'
              ? st.bgColor
              : '';
      const hlKey = rawHl ? mapHighlightKey(rawHl) : null;
      if (hlKey && hlKey !== 'none') {
        html = `<mark class="hl-${hlKey}" data-hl="${hlKey}">${html}</mark>`;
      }
    }
    parts.push(html);
  }
  return sanitizeInlineHtml(parts.join(''));
}

function mubuSegmentsToPlain(segments: MubuTextSegment[]): string {
  return segments
    .map((seg) => (seg && typeof seg.text === 'string' ? seg.text : ''))
    .join('')
    .trim();
}

function convertMubuRawNode(raw: MubuRawNode): OutlineNode {
  let html = '';
  if (typeof raw.text === 'string') {
    html = convertHtmlStringToZhijiInline(raw.text);
  } else if (Array.isArray(raw.text)) {
    html = mubuSegmentsToInlineHtml(raw.text);
  }

  let note = '';
  if (typeof raw.note === 'string') {
    note = convertHtmlStringToPlainNote(raw.note);
  } else if (Array.isArray(raw.note)) {
    note = mubuSegmentsToPlain(raw.note);
  }

  // Heading 1..3
  const headingNum = Number(raw.heading || 0);
  const heading = (headingNum >= 1 && headingNum <= 3 ? headingNum : 0) as 0 | 1 | 2 | 3;

  // Todo / finish status
  // Verified from live Mubu dump: taskStatus=1 -> unchecked checkbox, taskStatus=2 -> checked checkbox!
  let checked: boolean | null = null;
  if (raw.taskStatus === 2) {
    checked = true;
  } else if (raw.taskStatus === 1) {
    checked = false;
  } else if (typeof raw.checked === 'boolean') {
    checked = raw.checked;
  } else if (raw.finish === true || raw.finished === true) {
    // Mubu "已完成" (Cmd+Enter) renders strikethrough; preserve as completed state
    checked = true;
  }

  // Images (preserve accessible http(s) / data images)
  const images: OutlineImage[] = [];
  if (Array.isArray(raw.images)) {
    for (const im of raw.images) {
      let src = im?.src || im?.url || im?.uri || '';
      if (src && !/^https?:\/\//i.test(src) && !/^data:/i.test(src) && src.startsWith('document_image/')) {
        src = `https://api2.mubu.com/v3/photo/${src}`;
      }
      if (src && isSafeHttpOrDataUrl(src)) {
        images.push({
          id: uid('img'),
          src,
          name: im?.name || '幕布图片',
          width: typeof im?.width === 'number' ? im.width : typeof im?.w === 'number' ? im.w : 280,
        });
      }
    }
  }

  const children = Array.isArray(raw.children)
    ? raw.children.map((c) => convertMubuRawNode(c))
    : [];

  return createNode({
    html,
    note,
    heading,
    collapsed: Boolean(raw.collapsed && children.length > 0),
    checked,
    icon: typeof raw.icon === 'string' ? raw.icon : typeof raw.emoji === 'string' ? raw.emoji : '',
    images,
    children,
  });
}

function tryParseMubuDataJson(doc: Document): ParsedPasteResult | null {
  const el = doc.querySelector<HTMLElement>('.mm-editor-clipboard[data-json], [data-json]');
  if (!el) return null;
  const encoded = el.getAttribute('data-json');
  if (!encoded) return null;

  let payload: unknown;
  try {
    payload = JSON.parse(decodeURIComponent(encoded));
  } catch {
    try {
      payload = JSON.parse(encoded);
    } catch {
      return null;
    }
  }

  if (!payload || typeof payload !== 'object') return null;
  const obj = payload as Record<string, unknown>;

  // Case 1: Mubu partial inline text copy -> {"type":"text","data":[{type:1,style:{},text:"..."}]}
  if (obj.type === 'text' && Array.isArray(obj.data)) {
    const inlineHtml = mubuSegmentsToInlineHtml(obj.data as MubuTextSegment[]);
    if (inlineHtml) {
      return { kind: 'inline', html: inlineHtml };
    }
    return null;
  }

  // Case 2: Mubu Outliner nodes -> {"type":"nodes","data":[...MubuRawNode]}
  let rawNodes: MubuRawNode[] | null = null;
  if (obj.type === 'nodes' && Array.isArray(obj.data)) {
    rawNodes = obj.data as MubuRawNode[];
  }
  // Case 3: Mubu Mindmap define -> {"type":"define","data":{"nodes":[...MubuRawNode]}}
  else if (
    obj.type === 'define' &&
    obj.data &&
    typeof obj.data === 'object' &&
    Array.isArray((obj.data as Record<string, unknown>).nodes)
  ) {
    rawNodes = (obj.data as { nodes: MubuRawNode[] }).nodes;
  }
  // Case 4: Generic { nodes: [...] }
  else if (Array.isArray(obj.nodes)) {
    rawNodes = obj.nodes as MubuRawNode[];
  }

  if (!rawNodes || rawNodes.length === 0) return null;
  const nodes = rawNodes.map((n) => convertMubuRawNode(n));
  return { kind: 'nodes', nodes, source: 'mubu-json' };
}

/* -------------------------------------------------------------------------- */
/*  Layer 2: HTML Structure Parser (Mubu fallback HTML + nested UL/OL + DOM)  */
/* -------------------------------------------------------------------------- */

function parseLiElement(li: HTMLElement): OutlineNode {
  const directChildren = Array.from(li.children) as HTMLElement[];

  // Mubu fallback HTML structure:
  // <li><span class="content mubu-node">...</span><br/><span class="note">...</span><ul class="children">...</ul></li>
  const contentSpan = directChildren.find((c) => c.classList.contains('mubu-node') || c.classList.contains('content'));
  const noteSpan = directChildren.find((c) => c.classList.contains('note'));

  // Extract child lists (note: Mubu emits multiple sibling <ul class="children"> inside one <li>!)
  const childLists = directChildren.filter((c) => c.tagName === 'UL' || c.tagName === 'OL');
  const children: OutlineNode[] = [];
  for (const listEl of childLists) {
    for (const subLi of Array.from(listEl.children)) {
      if (subLi.tagName === 'LI') {
        children.push(parseLiElement(subLi as HTMLElement));
      }
    }
  }

  // Extract checkbox if present
  let checked: boolean | null = null;
  const cb = li.querySelector<HTMLInputElement>(':scope > input[type="checkbox"], :scope > label > input[type="checkbox"]');
  if (cb) {
    checked = Boolean(cb.checked || cb.hasAttribute('checked'));
  }

  // Extract heading if present
  let heading: 0 | 1 | 2 | 3 = 0;
  const headingEl = directChildren.find((c) => /^H[1-3]$/.test(c.tagName));
  if (headingEl) {
    heading = Number(headingEl.tagName[1]) as 1 | 2 | 3;
  } else if (li.classList.contains('heading1') || li.classList.contains('h1')) {
    heading = 1;
  } else if (li.classList.contains('heading2') || li.classList.contains('h2')) {
    heading = 2;
  } else if (li.classList.contains('heading3') || li.classList.contains('h3')) {
    heading = 3;
  }

  // Extract images directly owned by this <li> (not inside child <ul>/<ol>)
  const images: OutlineImage[] = [];
  const collectDirectImgs = (el: HTMLElement) => {
    for (const child of Array.from(el.children) as HTMLElement[]) {
      if (child.tagName === 'UL' || child.tagName === 'OL') continue;
      if (child.tagName === 'IMG') {
        const src = child.getAttribute('src') || '';
        if (src && isSafeHttpOrDataUrl(src)) {
          images.push({
            id: uid('img'),
            src,
            name: child.getAttribute('alt') || '粘贴图片',
            width: 280,
          });
        }
      } else {
        collectDirectImgs(child);
      }
    }
  };
  collectDirectImgs(li);

  let html = '';
  if (contentSpan) {
    html = convertHtmlStringToZhijiInline(contentSpan.innerHTML);
  } else {
    // Collect everything inside <li> except nested <ul>/<ol>, .note, and checkbox
    const parts: string[] = [];
    for (const child of Array.from(li.childNodes)) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const cel = child as HTMLElement;
        if (cel.tagName === 'UL' || cel.tagName === 'OL' || cel === noteSpan) continue;
        if (cel.tagName === 'BR' && cel.nextElementSibling === noteSpan) continue;
        if (cel.tagName === 'P' || cel.tagName === 'DIV') {
          const piece = Array.from(cel.childNodes)
            .map((cc) => convertInlineDomNode(cc, false))
            .join('')
            .trim();
          if (piece) parts.push(piece);
          continue;
        }
      }
      const piece = convertInlineDomNode(child, false);
      if (piece) parts.push(piece);
    }
    html = sanitizeInlineHtml(parts.join('')).trim();
  }

  const note = noteSpan ? convertHtmlStringToPlainNote(noteSpan.innerHTML) : '';

  return createNode({
    html,
    note,
    heading,
    checked,
    images,
    children,
  });
}

function tryParseHtmlStructure(rawHtml: string): ParsedPasteResult | null {
  if (!rawHtml || !rawHtml.trim()) return null;
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');

  // 1. Mubu native lossless JSON first!
  const mubuJsonResult = tryParseMubuDataJson(doc);
  if (mubuJsonResult) return mubuJsonResult;

  // 2. Mubu HTML clipboard wrapper without data-json
  const mubuList = doc.querySelector<HTMLElement>('ul.mm-editor-clipboard');
  if (mubuList) {
    const topLis = Array.from(mubuList.children).filter((c) => c.tagName === 'LI') as HTMLElement[];
    if (topLis.length > 0) {
      return {
        kind: 'nodes',
        nodes: topLis.map((li) => parseLiElement(li)),
        source: 'mubu-html',
      };
    }
  }

  // 3. Generic nested <ul> / <ol> lists (Notion, Workflowy, Feishu, Word, web pages)
  const body = doc.body;
  if (!body) return null;

  const hasList = Boolean(body.querySelector('ul > li, ol > li'));
  if (hasList) {
    const out: OutlineNode[] = [];
    const walkTop = (container: HTMLElement) => {
      for (const child of Array.from(container.children) as HTMLElement[]) {
        const tag = child.tagName;
        if (tag === 'UL' || tag === 'OL') {
          for (const li of Array.from(child.children)) {
            if (li.tagName === 'LI') out.push(parseLiElement(li as HTMLElement));
          }
        } else if (child.querySelector('ul > li, ol > li')) {
          walkTop(child);
        } else if (/^H[1-6]$/.test(tag) || tag === 'P' || tag === 'DIV') {
          const inline = convertHtmlStringToZhijiInline(child.innerHTML);
          if (stripHtml(inline).trim()) {
            const heading = /^H[1-3]$/.test(tag) ? (Number(tag[1]) as 1 | 2 | 3) : 0;
            out.push(createNode({ html: inline, heading }));
          }
        }
      }
    };
    walkTop(body);
    if (out.length > 0) {
      return { kind: 'nodes', nodes: out, source: 'html-list' };
    }
  }

  // 4. Multiple top-level block elements (e.g. multiple <p>, <div>, <h1..h3>) -> multi-node paste
  const blockEls = Array.from(body.children).filter((el) => {
    const t = el.tagName;
    return (
      ['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE'].includes(t) &&
      (el.textContent || '').trim().length > 0
    );
  }) as HTMLElement[];

  if (blockEls.length >= 2) {
    const nodes: OutlineNode[] = [];
    for (const blk of blockEls) {
      if (blk.tagName === 'BLOCKQUOTE' && nodes.length > 0) {
        const q = convertHtmlStringToPlainNote(blk.innerHTML);
        if (q) {
          const prev = nodes[nodes.length - 1];
          prev.note = prev.note ? `${prev.note}\n${q}` : q;
          continue;
        }
      }
      const inline = convertHtmlStringToZhijiInline(blk.innerHTML);
      if (stripHtml(inline).trim()) {
        const heading = /^H[1-3]$/.test(blk.tagName) ? (Number(blk.tagName[1]) as 1 | 2 | 3) : 0;
        nodes.push(createNode({ html: inline, heading }));
      }
    }
    if (nodes.length >= 2) {
      return { kind: 'nodes', nodes, source: 'html-list' };
    }
  }

  // 5. Single inline formatted snippet (keep rich styles like bold, color, highlight, link)
  const singleInline = convertHtmlStringToZhijiInline(body.innerHTML);
  if (singleInline && stripHtml(singleInline).trim()) {
    return { kind: 'inline', html: singleInline };
  }

  return null;
}

/* -------------------------------------------------------------------------- */
/*  Layer 3: Plain-Text Indented Outline + Mubu Note (`｜ ` / `| `) Parser     */
/* -------------------------------------------------------------------------- */

function parsePlainInlineToHtml(text: string): string {
  // Support basic Markdown inline markers when pasting Markdown text, plus auto-linkify URLs
  const withLinks = linkifyText(text);
  return sanitizeInlineHtml(
    withLinks
      .replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>')
      .replace(/~~([^~\n]+)~~/g, '<s>$1</s>')
      .replace(/`([^`\n]+)`/g, '<code class="inline-code">$1</code>')
  );
}

/**
 * Parses Mubu plain text, indented outlines, Markdown lists, or multi-line plain text
 * into a structured OutlineNode[] tree.
 *
 * Handles:
 *  - 4-space / 2-space / tab indentation hierarchy
 *  - Mubu note lines starting with `｜` (U+FF5C) or `|` (U+007C), plus Markdown `> ` quotes
 *  - Inline Mubu ` | note` when a line has ` | https://...` or explicit note lines
 *  - Bullet prefixes (`- `, `* `, `+ `, `• `, `· `, `◦ `, `▪ `)
 *  - Markdown headings (`# `, `## `, `### `) and checkboxes (`- [ ] `, `- [x] `, `☐ `, `☑ `)
 *  - Bare `https://...` auto-linkification
 */
export function parsePlainTextToNodes(rawPlain: string): OutlineNode[] {
  const normalized = rawPlain.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rawLines = normalized.split('\n');

  const root: OutlineNode[] = [];
  const stack: Array<{ indent: number; node: OutlineNode }> = [];
  let lastNode: OutlineNode | null = null;

  for (const rawLine of rawLines) {
    if (!rawLine.trim()) continue;

    // Expand tabs to 4 spaces (matches Mubu's 4-space indent convention)
    const expanded = rawLine.replace(/\t/g, '    ');
    const leadingMatch = expanded.match(/^ */);
    const indent = leadingMatch ? leadingMatch[0].length : 0;
    let content = expanded.slice(indent).trim();
    if (!content) continue;

    // Mubu note line: starts with fullwidth `｜` or ASCII `|` (e.g. "        ｜ 出发前检查搭扣" or "| 在 Cusor 中...")
    const mubuNoteMatch = content.match(/^[｜|]\s*(.*)$/);
    if (mubuNoteMatch && lastNode) {
      const noteLine = mubuNoteMatch[1].trim();
      if (noteLine) {
        lastNode.note = lastNode.note ? `${lastNode.note}\n${noteLine}` : noteLine;
      }
      continue;
    }

    // Markdown blockquote note line: `> ...`
    const quoteMatch = content.match(/^>\s+(.*)$/);
    if (quoteMatch && lastNode) {
      const noteLine = quoteMatch[1].trim();
      if (noteLine) {
        lastNode.note = lastNode.note ? `${lastNode.note}\n${noteLine}` : noteLine;
      }
      continue;
    }

    // Optional heading `# `, `## `, `### `
    let heading: 0 | 1 | 2 | 3 = 0;
    const hMatch = content.match(/^(#{1,3})\s+(.+)$/);
    if (hMatch) {
      heading = hMatch[1].length as 1 | 2 | 3;
      content = hMatch[2].trim();
    }

    // Strip standard bullet markers (`- `, `* `, `+ `, `• `, `· `, `◦ `, `▪ `), but preserve `1、` / `2、`
    content = content.replace(/^(?:[-*+•·◦▪])\s+/, '');

    // Optional todo checkbox prefix
    let checked: boolean | null = null;
    if (/^\[x\]\s+/i.test(content)) {
      checked = true;
      content = content.replace(/^\[x\]\s+/i, '');
    } else if (/^\[\s?\]\s+/.test(content)) {
      checked = false;
      content = content.replace(/^\[\s?\]\s+/, '');
    } else if (/^☑\s*/.test(content)) {
      checked = true;
      content = content.replace(/^☑\s*/, '');
    } else if (/^☐\s*/.test(content)) {
      checked = false;
      content = content.replace(/^☐\s*/, '');
    }

    const node = createNode({
      html: parsePlainInlineToHtml(content),
      heading,
      checked,
    });

    while (stack.length > 0 && stack[stack.length - 1].indent >= indent) {
      stack.pop();
    }
    if (stack.length > 0) {
      stack[stack.length - 1].node.children.push(node);
    } else {
      root.push(node);
    }
    stack.push({ indent, node });
    lastNode = node;
  }

  return root;
}

/* -------------------------------------------------------------------------- */
/*  Public Entrypoints                                                        */
/* -------------------------------------------------------------------------- */

export function parseClipboardPayloads(payload: {
  html?: string;
  plain?: string;
}): ParsedPasteResult | null {
  const html = payload.html || '';
  const plain = payload.plain || '';

  // Priority 1: Structured HTML (Mubu data-json, Mubu UL, Notion/Feishu/Word UL/OL, multi-block HTML)
  if (html.trim()) {
    const htmlParsed = tryParseHtmlStructure(html);
    if (htmlParsed) {
      if (htmlParsed.kind === 'nodes') {
        return htmlParsed;
      }
      // If HTML only yielded a single inline snippet, check if plain text actually has multi-line hierarchy!
      // (Some apps wrap multi-line indented text in a single <span>/<pre>.)
      const plainLines = plain
        .replace(/\r\n/g, '\n')
        .split('\n')
        .filter((l) => l.trim().length > 0);
      if (plainLines.length >= 2) {
        const plainNodes = parsePlainTextToNodes(plain);
        if (plainNodes.length > 0) {
          return { kind: 'nodes', nodes: plainNodes, source: 'plain-tree' };
        }
      }
      return htmlParsed;
    }
  }

  // Priority 2: Plain text
  if (!plain) return null;
  const nonEmptyLines = plain
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);

  if (nonEmptyLines.length === 0) return null;

  // Single-line plain text -> inline insertion unless it clearly has list/todo/heading syntax on an empty node
  if (nonEmptyLines.length === 1) {
    const single = nonEmptyLines[0].trim();
    return {
      kind: 'inline',
      html: sanitizeInlineHtml(linkifyText(single)),
    };
  }

  // Multi-line plain text -> structured tree!
  const nodes = parsePlainTextToNodes(plain);
  if (nodes.length === 0) return null;
  return { kind: 'nodes', nodes, source: 'plain-tree' };
}

export function parseClipboardToOutline(clipboardData: DataTransfer | null): ParsedPasteResult | null {
  if (!clipboardData) return null;
  const html = clipboardData.getData('text/html') || '';
  const plain = clipboardData.getData('text/plain') || '';
  return parseClipboardPayloads({ html, plain });
}

/* -------------------------------------------------------------------------- */
/*  Bidirectional Clipboard Serializer (Zhiji -> Zhiji / Mubu compatible!)    */
/* -------------------------------------------------------------------------- */

function zhijiNodeToMubuRaw(node: OutlineNode): MubuRawNode {
  return {
    id: node.id,
    text: `<span>${sanitizeInlineHtml(node.html)}</span>`,
    note: node.note ? `<span>${escapeInlineText(node.note).replace(/\n/g, '<br/>')}</span>` : undefined,
    heading: node.heading || undefined,
    collapsed: Boolean(node.collapsed),
    taskStatus: node.checked === true ? 2 : node.checked === false ? 1 : undefined,
    finish: node.checked === true ? true : undefined,
    icon: node.icon || undefined,
    images: node.images?.length
      ? node.images.map((im) => ({ src: im.src, width: im.width, name: im.name }))
      : undefined,
    children: node.children.map((c) => zhijiNodeToMubuRaw(c)),
  };
}

function renderMubuCompatListHtml(nodes: OutlineNode[]): string {
  return nodes
    .map((n) => {
      const noteHtml = n.note
        ? `<br/><span class="note"><span>${escapeInlineText(n.note).replace(/\n/g, '<br/>')}</span></span>`
        : '';
      const childrenHtml = n.children.length
        ? n.children.map((c) => `<ul class="children">${renderMubuCompatListHtml([c])}</ul>`).join('')
        : '';
      return `<li><span class="content mubu-node"><span>${sanitizeInlineHtml(n.html)}</span></span>${noteHtml}${childrenHtml}</li>`;
    })
    .join('');
}

function renderMubuCompatPlain(nodes: OutlineNode[], depth = 0): string {
  const indent = '    '.repeat(depth);
  const lines: string[] = [];
  for (const n of nodes) {
    const prefix = n.icon ? `${n.icon} ` : '';
    lines.push(`${indent}${prefix}${stripHtml(n.html)}`);
    if (n.note?.trim()) {
      for (const nl of n.note.split('\n')) {
        lines.push(`${indent}｜ ${nl}`);
      }
    }
    if (n.children.length) {
      lines.push(renderMubuCompatPlain(n.children, depth + 1));
    }
  }
  return lines.join('\n');
}

export function serializeNodesToClipboard(nodes: OutlineNode[]): { html: string; plain: string } {
  const payload = {
    type: 'nodes',
    data: nodes.map((n) => zhijiNodeToMubuRaw(n)),
  };
  const encoded = encodeURIComponent(JSON.stringify(payload));
  const html = `<ul class="mm-editor-clipboard" data-type="outline" data-json="${encoded}">${renderMubuCompatListHtml(nodes)}</ul>`;
  const plain = renderMubuCompatPlain(nodes, 0);
  return { html, plain };
}
