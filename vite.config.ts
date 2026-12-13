import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function stripKatexLegacyFonts(): Plugin {
  return {
    name: 'strip-katex-legacy-fonts',
    enforce: 'pre',
    transform(code, id) {
      if (id.includes('katex') && id.endsWith('.css')) {
        // Keep only modern woff2 fonts; drop legacy woff/ttf fallbacks
        const cleaned = code.replace(
          /,url\(fonts\/[^)]+\.(?:woff|ttf)\) format\("(?:woff|truetype)"\)/g,
          ''
        );
        return { code: cleaned, map: null };
      }
      return null;
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [stripKatexLegacyFonts(), react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          markdown: ['marked', 'highlight.js', 'dompurify', 'katex'],
          icons: ['lucide-react'],
        },
      },
    },
  },
});
