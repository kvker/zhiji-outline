import type { OutlineImage } from '../../types';

export const MIN_IMAGE_WIDTH = 120;
export const MAX_IMAGE_WIDTH = 720;

export function clampImageWidth(width: number): number {
  return Math.max(MIN_IMAGE_WIDTH, Math.min(MAX_IMAGE_WIDTH, Math.round(width)));
}

export function resizeImage(images: OutlineImage[], imgId: string, nextWidth: number): OutlineImage[] {
  return images.map((im) => (im.id === imgId ? { ...im, width: clampImageWidth(nextWidth) } : im));
}

export function reorderImages(images: OutlineImage[], idx: number, dir: -1 | 1): OutlineImage[] | null {
  const targetIdx = idx + dir;
  if (targetIdx < 0 || targetIdx >= images.length) return null;
  const next = [...images];
  [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
  return next;
}

export function removeImage(images: OutlineImage[], imgId: string): OutlineImage[] {
  return images.filter((im) => im.id !== imgId);
}
