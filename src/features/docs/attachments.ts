import type { DocAttachment, OutlineImage } from '../../types';
import { uid } from '../../utils/tree';

export function isMarkdownFile(file: Pick<File, 'name'>): boolean {
  return /\.(md|markdown)$/i.test(file.name);
}

export function makeMarkdownAttachment(file: { name: string; size: number }, content: string): DocAttachment {
  return {
    id: uid('att'),
    name: file.name,
    content,
    size: file.size,
    updatedAt: Date.now(),
    mimeType: 'text/markdown',
  };
}

export function makeOutlineImage(dataUrl: string, name: string, naturalWidth: number, naturalHeight: number): OutlineImage {
  return {
    id: uid('img'),
    src: dataUrl,
    name: name || `图片_${new Date().toLocaleTimeString()}.png`,
    width: Math.min(320, Math.max(200, naturalWidth || 280)),
    naturalWidth,
    naturalHeight,
  };
}

export type ImportedFormat = 'md' | 'opml' | 'txt';

export function detectImportFormat(format: ImportedFormat, fileName: string): ImportedFormat {
  const lower = fileName.toLowerCase();
  if (format === 'opml' || lower.endsWith('.opml') || lower.endsWith('.xml')) return 'opml';
  if (format === 'txt' || lower.endsWith('.txt')) return 'txt';
  return 'md';
}

export function stripImportExtension(fileName: string): string {
  return fileName.replace(/\.(md|markdown|opml|xml|txt)$/i, '');
}
