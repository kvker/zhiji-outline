import { describe, expect, it } from 'vitest';
import {
  detectImportFormat,
  isMarkdownFile,
  makeMarkdownAttachment,
  makeOutlineImage,
  stripImportExtension,
} from '../src/features/docs/attachments';

describe('attachment helpers', () => {
  it('detects markdown file names', () => {
    expect(isMarkdownFile({ name: 'note.MD' })).toBe(true);
    expect(isMarkdownFile({ name: 'note.markdown' })).toBe(true);
    expect(isMarkdownFile({ name: 'note.txt' })).toBe(false);
  });

  it('makes markdown attachments with metadata', () => {
    const att = makeMarkdownAttachment({ name: 'a.md', size: 12 }, 'hello');
    expect(att.name).toBe('a.md');
    expect(att.size).toBe(12);
    expect(att.content).toBe('hello');
    expect(att.mimeType).toBe('text/markdown');
    expect(att.id.startsWith('att_')).toBe(true);
  });

  it('detects import formats by extension or requested format', () => {
    expect(detectImportFormat('md', 'a.opml')).toBe('opml');
    expect(detectImportFormat('md', 'a.xml')).toBe('opml');
    expect(detectImportFormat('md', 'a.txt')).toBe('txt');
    expect(detectImportFormat('txt', 'a.md')).toBe('txt');
    expect(detectImportFormat('md', 'a.md')).toBe('md');
    expect(stripImportExtension('a.b.markdown')).toBe('a.b');
  });

  it('builds outline images with clamped width and default name', () => {
    const img = makeOutlineImage('data:image/png;base64,x', '', 500, 300);
    expect(img.width).toBe(320);
    expect(img.naturalWidth).toBe(500);
    expect(img.naturalHeight).toBe(300);
    expect(img.name).toContain('图片_');
    const small = makeOutlineImage('data:image/png;base64,x', 'small.png', 100, 50);
    expect(small.width).toBe(200);
    expect(small.name).toBe('small.png');
  });
});
