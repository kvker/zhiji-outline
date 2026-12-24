import { useEffect, useState } from 'react';
import type { DisplaySettings } from '../../types';

const FONT_MAP = {
  system: 'var(--font-system)',
  serif: 'var(--font-serif)',
  mono: 'var(--font-mono)',
} as const;
const SIZE_MAP = { sm: '14.5px', md: '16px', lg: '17.5px', xl: '19.5px' } as const;

/** Track prefers-color-scheme and apply theme/font settings to the document root. */
export function useDisplaySettings(display: DisplaySettings): void {
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    setSystemDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const { theme, fontFamily, fontSize, relaxedSpacing } = display;
    const effectiveTheme = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;
    document.body.classList.toggle('dark-theme', effectiveTheme === 'dark');

    const root = document.documentElement;
    root.style.setProperty('--app-font', FONT_MAP[fontFamily]);
    root.style.setProperty('--doc-font-size', SIZE_MAP[fontSize]);
    root.style.setProperty('--doc-line-height', relaxedSpacing ? '1.9' : '1.65');
    root.style.setProperty('--node-gap', relaxedSpacing ? '6px' : '3px');
  }, [display, systemDark]);
}
