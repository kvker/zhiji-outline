import { useEffect } from 'react';
import type { MutableRefObject, RefObject } from 'react';

export interface TocSpyParams {
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  rowRefs: RefObject<Map<string, HTMLDivElement>>;
  tocScrollLockUntil: MutableRefObject<number>;
  onActiveTocChange: (nodeId: string | null) => void;
}

/** Report the row closest to the top viewport anchor while scrolling. */
export function useTocSpy({ scrollContainerRef, rowRefs, tocScrollLockUntil, onActiveTocChange }: TocSpyParams): void {
  useEffect(() => {
    const scroller = scrollContainerRef.current;
    if (!scroller) return;
    let raf = 0;
    const onScroll = () => {
      if (Date.now() < tocScrollLockUntil.current) return;
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const scRect = scroller.getBoundingClientRect();
        let bestId: string | null = null;
        let bestDist = Infinity;
        for (const [id, row] of rowRefs.current?.entries() || []) {
          const r = row.getBoundingClientRect();
          const dist = Math.abs(r.top - (scRect.top + 88));
          if (r.bottom >= scRect.top && dist < bestDist) {
            bestDist = dist;
            bestId = id;
          }
        }
        if (bestId) onActiveTocChange(bestId);
      });
    };
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      scroller.removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [onActiveTocChange, scrollContainerRef, tocScrollLockUntil, rowRefs]);
}
