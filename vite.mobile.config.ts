import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const repoRoot = path.dirname(fileURLToPath(import.meta.url));
const mobileRoot = path.join(repoRoot, 'mobile');

// بیلد تک‌فایلی نسخه اندروید (root = mobile ⇒ خروجی mobile/dist/index.html)
export default defineConfig({
  root: mobileRoot,
  plugins: [react(), tailwindcss(), viteSingleFile()],
  resolve: { alias: { '@': path.join(repoRoot, 'src') } },
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2020', chunkSizeWarningLimit: 4096 },
  server: { fs: { allow: [repoRoot] } },
});
