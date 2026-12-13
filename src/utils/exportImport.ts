import type { DocItem, OutlineNode } from '../types';
import { createNode, stripHtml } from './tree';
import { escapeInlineText, sanitizeInlineHtml } from './richText';

function inlineHtmlToMarkdown(html: string): string {
  if (!html) return '';
  const div = document.createElement('div');
  div.innerHTML = html;
  const serialize = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.nodeValue || '';
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const el = node as HTMLElement;
    const inner = [...el.childNodes].map(serialize).join('');
    switch (el.tagName) {
      case 'B':
      case 'STRONG':
        return `**${inner}**`;
      case 'I':
      case 'EM':
        return `*${inner}*`;
      case 'S':
      case 'DEL':
      case 'STRIKE':
        return `~~${inner}~~`;
      case 'CODE':
        return `\`${inner}\``;
      case 'MARK':
        return `==${inner}==`;
      case 'A':
        return `[${inner}](${el.getAttribute('href') || ''})`;
      case 'BR':
        return ' ';
      default:
        return inner;
    }
  };
  return [...div.childNodes].map(serialize).join('').trim();
}

export function nodesToMarkdown(nodes: OutlineNode[], title?: string): string {
  const lines: string[] = [];
  if (title) {
    lines.push(`# ${title}`, '');
  }
  const walk = (list: OutlineNode[], depth: number) => {
    const indent = '  '.repeat(depth);
    for (const n of list) {
      const iconPrefix = n.icon ? `${n.icon} ` : '';
      const todoPrefix = n.checked === true ? '[x] ' : n.checked === false ? '[ ] ' : '';
      const headingPrefix = n.heading && depth === 0 ? `${'#'.repeat(n.heading + 1)} ` : '';
      const text = inlineHtmlToMarkdown(n.html) || '';
      if (headingPrefix) {
        lines.push(`${headingPrefix}${iconPrefix}${todoPrefix}${text}`);
      } else {
        lines.push(`${indent}- ${todoPrefix}${iconPrefix}${text}`);
      }
      if (n.note?.trim()) {
        for (const noteLine of n.note.split('\n')) {
          lines.push(`${indent}  > ${noteLine}`);
        }
      }
      if (n.images?.length) {
        for (const img of n.images) {
          lines.push(`${indent}  ![${img.name}](${img.src.startsWith('data:') ? img.name : img.src})`);
        }
      }
      if (n.children.length) walk(n.children, depth + 1);
    }
  };
  walk(nodes, 0);
  return lines.join('\n') + '\n';
}

export function nodesToPlainText(nodes: OutlineNode[], title?: string): string {
  const lines: string[] = [];
  if (title) lines.push(title, '');
  const walk = (list: OutlineNode[], depth: number) => {
    const indent = '  '.repeat(depth);
    for (const n of list) {
      const todo = n.checked === true ? '[✓] ' : n.checked === false ? '[ ] ' : '';
      const icon = n.icon ? `${n.icon} ` : '• ';
      lines.push(`${indent}${icon}${todo}${stripHtml(n.html)}`);
      if (n.note?.trim()) lines.push(`${indent}  (${n.note.trim()})`);
      if (n.children.length) walk(n.children, depth + 1);
    }
  };
  walk(nodes, 0);
  return lines.join('\n') + '\n';
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function nodesToOpml(nodes: OutlineNode[], title: string): string {
  const renderList = (list: OutlineNode[], depth: number): string =>
    list
      .map((n) => {
        const pad = '  '.repeat(depth);
        const text = escapeXml((n.icon ? `${n.icon} ` : '') + stripHtml(n.html));
        const noteAttr = n.note ? ` _note="${escapeXml(n.note)}"` : '';
        if (!n.children.length) {
          return `${pad}<outline text="${text}"${noteAttr} />`;
        }
        return `${pad}<outline text="${text}"${noteAttr}>\n${renderList(n.children, depth + 1)}\n${pad}</outline>`;
      })
      .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0">\n  <head>\n    <title>${escapeXml(title)}</title>\n  </head>\n  <body>\n${renderList(nodes, 2)}\n  </body>\n</opml>\n`;
}

export function docToStandaloneHtml(doc: DocItem): string {
  const renderNodes = (list: OutlineNode[]): string => {
    if (!list.length) return '';
    return `<ul>${list
      .map((n) => {
        const icon = n.icon ? `<span class="icon">${n.icon}</span>` : '';
        const todo =
          n.checked === true
            ? '<span class="todo done">☑</span>'
            : n.checked === false
              ? '<span class="todo">☐</span>'
              : '';
        const cls = [
          n.heading ? `h${n.heading}` : '',
          n.checked === true ? 'finished' : '',
        ]
          .filter(Boolean)
          .join(' ');
        const note = n.note ? `<div class="note">${escapeInlineText(n.note)}</div>` : '';
        const imgs = n.images?.length
          ? `<div class="imgs">${n.images.map((i) => `<img src="${i.src}" alt="${escapeXml(i.name)}" />`).join('')}</div>`
          : '';
        return `<li class="${cls}"><div class="row">${icon}${todo}<span class="txt">${sanitizeInlineHtml(n.html)}</span></div>${note}${imgs}${renderNodes(n.children)}</li>`;
      })
      .join('')}</ul>`;
  };

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeXml(doc.title)} · 枝记分享</title>
<style>
  body { margin: 0; background: #f4f5f7; color: #2b2b2b; font: 16px/1.68 -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif; padding: 32px 16px; }
  main { max-width: 820px; margin: 0 auto; background: #fff; padding: 48px 56px; border-radius: 8px; box-shadow: 0 2px 12px rgba(0,0,0,.05); }
  h1 { margin: 0 0 28px; font-size: 30px; font-weight: 600; }
  ul { list-style: disc; padding-left: 24px; margin: 4px 0; }
  li { margin: 6px 0; }
  .h1 > .row .txt { font-size: 21px; font-weight: 600; }
  .h2 > .row .txt { font-size: 18px; font-weight: 600; }
  .h3 > .row .txt { font-size: 16px; font-weight: 600; }
  .finished > .row .txt { text-decoration: line-through; color: #999; }
  .note { color: #8c8c8c; font-size: 13.5px; margin: 3px 0 6px; }
  code.inline-code { background: #f0f0f2; color: #b44c38; padding: 1px 6px; border-radius: 4px; font-family: ui-monospace, monospace; font-size: .9em; }
  mark.hl-yellow { background: #fff3a1; padding: 0 2px; border-radius: 3px; }
  mark.hl-green { background: #d3f5d0; padding: 0 2px; border-radius: 3px; }
  mark.hl-blue { background: #d4ebff; padding: 0 2px; border-radius: 3px; }
  mark.hl-pink { background: #ffd9e8; padding: 0 2px; border-radius: 3px; }
  mark.hl-purple { background: #e8ddff; padding: 0 2px; border-radius: 3px; }
  mark.hl-orange { background: #ffe3c2; padding: 0 2px; border-radius: 3px; }
  .imgs { display: flex; flex-wrap: wrap; gap: 10px; margin: 8px 0; }
  .imgs img { max-width: 320px; border-radius: 8px; border: 1px solid #eee; }
</style>
</head>
<body><main><h1>${escapeXml(doc.title)}</h1>${renderNodes(doc.nodes)}</main></body>
</html>`;
}

export function markdownToNodes(md: string): { title: string; nodes: OutlineNode[] } {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  let title = '';
  const root: OutlineNode[] = [];
  const stack: Array<{ depth: number; node: OutlineNode }> = [];

  const mdInlineToHtml = (txt: string) =>
    sanitizeInlineHtml(
      escapeInlineText(txt)
        .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
        .replace(/~~(.+?)~~/g, '<s>$1</s>')
        .replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>')
        .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    );

  for (const rawLine of lines) {
    const line = rawLine.replace(/\t/g, '  ');
    if (!line.trim()) continue;

    // Document title H1
    if (!title && /^#\s+(.+)/.test(line)) {
      title = line.replace(/^#\s+/, '').trim();
      continue;
    }

    // Sub-headings become top-level or nested heading nodes
    const hMatch = line.match(/^(#{2,4})\s+(.+)/);
    if (hMatch) {
      const level = Math.min(3, hMatch[1].length - 1) as 1 | 2 | 3;
      const node = createNode({ html: mdInlineToHtml(hMatch[2].trim()), heading: level });
      const depth = level - 1;
      while (stack.length && stack[stack.length - 1].depth >= depth) stack.pop();
      if (stack.length) stack[stack.length - 1].node.children.push(node);
      else root.push(node);
      stack.push({ depth, node });
      continue;
    }

    // Blockquote attaches as note to last node
    if (/^\s*>\s?/.test(line) && stack.length) {
      const noteText = line.replace(/^\s*>\s?/, '').trim();
      const target = stack[stack.length - 1].node;
      target.note = target.note ? `${target.note}\n${noteText}` : noteText;
      continue;
    }

    // List item or plain line
    const listMatch = line.match(/^(\s*)(?:[-*+]|\d+\.)\s+(.*)$/);
    const spaces = listMatch ? listMatch[1].length : 0;
    let content = listMatch ? listMatch[2].trim() : line.trim();
    let checked: boolean | null = null;
    if (/^\[x\]\s+/i.test(content)) {
      checked = true;
      content = content.replace(/^\[x\]\s+/i, '');
    } else if (/^\[\s?\]\s+/.test(content)) {
      checked = false;
      content = content.replace(/^\[\s?\]\s+/, '');
    }
    const depth = Math.floor(spaces / 2) + (stack.some((s) => s.node.heading) ? 1 : 0);
    const node = createNode({ html: mdInlineToHtml(content), checked });
    while (stack.length && stack[stack.length - 1].depth >= depth) stack.pop();
    if (stack.length) stack[stack.length - 1].node.children.push(node);
    else root.push(node);
    stack.push({ depth, node });
  }

  return {
    title: title || '导入的文档',
    nodes: root.length ? root : [createNode({ html: '' })],
  };
}

export function opmlToNodes(xml: string): { title: string; nodes: OutlineNode[] } {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, 'text/xml');
  const title = doc.querySelector('head > title')?.textContent?.trim() || '导入的 OPML 文档';
  const body = doc.querySelector('body');
  const walk = (parentEl: Element): OutlineNode[] => {
    const out: OutlineNode[] = [];
    for (const child of Array.from(parentEl.children)) {
      if (child.tagName.toLowerCase() !== 'outline') continue;
      const text = child.getAttribute('text') || child.getAttribute('title') || '';
      const note = child.getAttribute('_note') || child.getAttribute('note') || '';
      out.push(
        createNode({
          html: sanitizeInlineHtml(escapeInlineText(text)),
          note,
          children: walk(child),
        })
      );
    }
    return out;
  };
  const nodes = body ? walk(body) : [];
  return {
    title,
    nodes: nodes.length ? nodes : [createNode({ html: '' })],
  };
}

export function plainTextToNodes(txt: string, fallbackTitle = '导入的文本'): { title: string; nodes: OutlineNode[] } {
  const lines = txt.replace(/\r\n/g, '\n').split('\n').filter((l) => l.trim().length > 0);
  if (!lines.length) return { title: fallbackTitle, nodes: [createNode({ html: '' })] };
  const root: OutlineNode[] = [];
  const stack: Array<{ indent: number; node: OutlineNode }> = [];
  for (const raw of lines) {
    const expanded = raw.replace(/\t/g, '  ');
    const indent = expanded.match(/^\s*/)?.[0].length || 0;
    const text = expanded.trim().replace(/^[•\-*]\s+/, '');
    const node = createNode({ html: sanitizeInlineHtml(escapeInlineText(text)) });
    while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
    if (stack.length) stack[stack.length - 1].node.children.push(node);
    else root.push(node);
    stack.push({ indent, node });
  }
  return { title: fallbackTitle, nodes: root.length ? root : [createNode({ html: '' })] };
}

export function triggerDownload(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}
