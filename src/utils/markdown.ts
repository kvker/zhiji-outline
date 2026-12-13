import { Marked } from 'marked';
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import json from 'highlight.js/lib/languages/json';
import python from 'highlight.js/lib/languages/python';
import css from 'highlight.js/lib/languages/css';
import xml from 'highlight.js/lib/languages/xml';
import markdownLang from 'highlight.js/lib/languages/markdown';
import sql from 'highlight.js/lib/languages/sql';
import yaml from 'highlight.js/lib/languages/yaml';
import go from 'highlight.js/lib/languages/go';
import rust from 'highlight.js/lib/languages/rust';
import java from 'highlight.js/lib/languages/java';
import cpp from 'highlight.js/lib/languages/cpp';
import diff from 'highlight.js/lib/languages/diff';
import shell from 'highlight.js/lib/languages/shell';
import DOMPurify from 'dompurify';
import katex from 'katex';

hljs.registerLanguage('bash', bash);
hljs.registerLanguage('sh', bash);
hljs.registerLanguage('zsh', bash);
hljs.registerLanguage('shell', shell);
hljs.registerLanguage('js', javascript);
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('jsx', javascript);
hljs.registerLanguage('ts', typescript);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('tsx', typescript);
hljs.registerLanguage('json', json);
hljs.registerLanguage('py', python);
hljs.registerLanguage('python', python);
hljs.registerLanguage('css', css);
hljs.registerLanguage('html', xml);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('md', markdownLang);
hljs.registerLanguage('markdown', markdownLang);
hljs.registerLanguage('sql', sql);
hljs.registerLanguage('yml', yaml);
hljs.registerLanguage('yaml', yaml);
hljs.registerLanguage('go', go);
hljs.registerLanguage('rust', rust);
hljs.registerLanguage('java', java);
hljs.registerLanguage('cpp', cpp);
hljs.registerLanguage('c', cpp);
hljs.registerLanguage('diff', diff);

export interface MarkdownHeading {
  id: string;
  level: number;
  text: string;
}

export interface RenderedMarkdown {
  html: string;
  headings: MarkdownHeading[];
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderMathExpressions(markdown: string): string {
  const placeholders: string[] = [];
  const stash = (str: string) => {
    const key = `@@CODE_STASH_${placeholders.length}@@`;
    placeholders.push(str);
    return key;
  };

  let text = markdown.replace(/```[\s\S]*?```/g, stash);
  text = text.replace(/`[^`\n]+`/g, stash);

  text = text.replace(/\$\$([\s\S]+?)\$\$/g, (_, expr) => {
    try {
      const rendered = katex.renderToString(expr.trim(), {
        displayMode: true,
        throwOnError: false,
      });
      return `\n<div class="katex-display-wrap">${rendered}</div>\n`;
    } catch {
      return `$$${expr}$$`;
    }
  });

  text = text.replace(/(?<!\$)\$(?!\$)([^\n$]+?)\$(?!\$)/g, (_, expr) => {
    try {
      return katex.renderToString(expr.trim(), {
        displayMode: false,
        throwOnError: false,
      });
    } catch {
      return `$${expr}$`;
    }
  });

  text = text.replace(/@@CODE_STASH_(\d+)@@/g, (_, idx) => placeholders[Number(idx)] ?? '');
  return text;
}

export function renderMarkdownDocument(source: string): RenderedMarkdown {
  const headings: MarkdownHeading[] = [];
  const usedIds = new Map<string, number>();

  const makeHeadingId = (rawText: string) => {
    const clean =
      rawText
        .replace(/<[^>]+>/g, '')
        .trim()
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s-]/gu, '')
        .replace(/\s+/g, '-') || 'section';
    const count = usedIds.get(clean) || 0;
    usedIds.set(clean, count + 1);
    return count === 0 ? `md-h-${clean}` : `md-h-${clean}-${count}`;
  };

  const marked = new Marked({
    gfm: true,
    breaks: true,
  });

  marked.use({
    renderer: {
      heading({ tokens, depth }) {
        const rendered = this.parser.parseInline(tokens);
        const plain = rendered.replace(/<[^>]+>/g, '').trim();
        const id = makeHeadingId(plain);
        headings.push({ id, level: depth, text: plain });
        return `<h${depth} id="${id}" data-md-heading="${id}">${rendered}</h${depth}>\n`;
      },
      code({ text, lang }) {
        const language = (lang || '').trim().split(/\s+/)[0].toLowerCase();
        let highlighted = '';
        let detectedLang = language;
        try {
          if (language && hljs.getLanguage(language)) {
            highlighted = hljs.highlight(text, { language }).value;
          } else {
            const auto = hljs.highlightAuto(text);
            highlighted = auto.value;
            detectedLang = detectedLang || auto.language || '';
          }
        } catch {
          highlighted = escapeHtml(text);
        }
        const langBadge = detectedLang
          ? `<span class="md-code-lang">${escapeHtml(detectedLang)}</span>`
          : '';
        return `<div class="md-code-block"><div class="md-code-toolbar">${langBadge}<button type="button" class="md-code-copy" data-copy-code="1" title="复制代码">复制</button></div><pre><code class="hljs${detectedLang ? ` language-${escapeHtml(detectedLang)}` : ''}">${highlighted}</code></pre></div>\n`;
      },
      table(token) {
        const headerCells = token.header
          .map((cell, i) => {
            const align = token.align[i] ? ` style="text-align:${token.align[i]}"` : '';
            return `<th${align}>${this.parser.parseInline(cell.tokens)}</th>`;
          })
          .join('');
        const bodyRows = token.rows
          .map(
            (row) =>
              `<tr>${row
                .map((cell, i) => {
                  const align = token.align[i] ? ` style="text-align:${token.align[i]}"` : '';
                  return `<td${align}>${this.parser.parseInline(cell.tokens)}</td>`;
                })
                .join('')}</tr>`
          )
          .join('');
        return `<div class="file-preview__markdown-table"><table><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table></div>\n`;
      },
      link({ href, title, tokens }) {
        const text = this.parser.parseInline(tokens);
        const safeHref = href || '#';
        const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
        return `<a href="${escapeHtml(safeHref)}"${titleAttr} target="_blank" rel="noopener noreferrer">${text}</a>`;
      },
    },
  });

  const preprocessed = renderMathExpressions(source || '');
  const rawHtml = marked.parse(preprocessed) as string;
  const cleanHtml = DOMPurify.sanitize(rawHtml, {
    ADD_TAGS: ['input', 'button', 'span', 'div', 'math', 'semantics', 'mrow', 'mi', 'mo', 'mn', 'msup', 'msub', 'mfrac', 'annotation'],
    ADD_ATTR: ['type', 'checked', 'disabled', 'target', 'rel', 'data-md-heading', 'data-copy-code', 'aria-hidden', 'style', 'class', 'id', 'title'],
  });

  return { html: cleanHtml, headings };
}
