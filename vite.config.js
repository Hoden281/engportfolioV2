import { defineConfig } from 'vite';
import { readdirSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { homePage, projectPage } from './src/templates.js';

const root = import.meta.dirname;
const projectFiles = readdirSync(resolve(root, 'projects')).filter((f) => f.endsWith('.html'));

// Fills the <!--home--> and <!--project--> markers from src/content.js.
const pages = () => ({
  name: 'pages',
  transformIndexHtml: {
    order: 'pre',
    handler: (html, { filename }) => html
      .replace('<!--home-->', homePage)
      .replace('<!--project-->', () => projectPage(basename(filename, '.html'))),
  },
});

export default defineConfig({
  base: './', // relative links, so the build works from any folder or host
  plugins: [pages()],
  build: {
    chunkSizeWarningLimit: 900, // three.js, loaded only when a model is about to show
    rollupOptions: {
      input: {
        index: resolve(root, 'index.html'),
        ...Object.fromEntries(projectFiles.map((f) => [basename(f, '.html'), resolve(root, 'projects', f)])),
      },
    },
  },
});
