import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));
const sourceRoot = resolve(projectRoot, 'src');

export default defineConfig({
  root: sourceRoot,
  publicDir: resolve(projectRoot, 'public'),
  base: './',
  build: {
    outDir: resolve(projectRoot, 'dist'),
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      input: {
        index: resolve(sourceRoot, 'index.html'),
        chat: resolve(sourceRoot, 'chat.html'),
        models: resolve(sourceRoot, 'models.html'),
        contact: resolve(sourceRoot, 'contact.html'),
        privacy: resolve(sourceRoot, 'privacy.html'),
        terms: resolve(sourceRoot, 'terms.html'),
      },
    },
  },
  test: {
    root: projectRoot,
    include: ['test/**/*.test.js'],
  },
});
