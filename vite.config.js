import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

const partials = new Map(['header', 'team', 'game', 'retail-networks'].map(name => [
  name, new URL(`./src/partials/${name}.html`, import.meta.url),
]));

export default defineConfig({
  base: './',
  plugins: [{
    name: 'lit-shared-sections',
    transformIndexHtml: {
      order: 'pre',
      handler(html, { filename }) {
        return html.replace(/<!-- site-(header|team|game|retail-networks) -->/g, (_, name) => {
          const section = readFileSync(partials.get(name), 'utf8');
          if (!filename.endsWith('/index.html')) return section;
          if (name === 'team') return section.replace('./src/assets/inner/team.webp', './src/assets/community/team.png');
          return section.replaceAll('./index.html#', '#');
        });
      },
    },
    handleHotUpdate({ file, server }) {
      if (file.includes('/src/partials/') && file.endsWith('.html')) {
        server.ws.send({ type: 'full-reload' });
      }
    },
  }],
  build: {
    manifest: true,
    rolldownOptions: { input: ['index.html', 'catalog.html', 'records.html'] },
  },
});
