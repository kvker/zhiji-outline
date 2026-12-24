import type { AppState } from '../types';

export function stableSerialize(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((v) => stableSerialize(v)).join(',')}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  return `{${keys
    .filter((k) => record[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${stableSerialize(record[k])}`)
    .join(',')}}`;
}

export async function hashText(text: string): Promise<string> {
  try {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    // Fallback for non-secure contexts: FNV-1a 64-ish pair
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ c, 0x85ebca6b) >>> 0;
    }
    return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}${text.length.toString(16)}`;
  }
}

export async function hashState(state: AppState): Promise<string> {
  return hashText(stableSerialize(state));
}

export function quickHash(text: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

/** 只比较笔记内容（文档/文件夹/模板/删除标记），忽略各自设备的界面偏好 */
export async function hashContent(state: AppState): Promise<string> {
  const sorted = <T extends { id: string }>(arr: T[] | undefined): T[] =>
    [...(arr || [])].sort((a, b) => a.id.localeCompare(b.id));
  return hashText(
    stableSerialize({
      docs: sorted(state.docs),
      folders: sorted(state.folders),
      customTemplates: sorted(state.customTemplates),
      deletedDocIds: [...(state.deletedDocIds || [])].sort(),
    })
  );
}
