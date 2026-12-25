import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { execFileSync, execFile } from 'node:child_process';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { nousDev } from './scripts/nous-dev.mjs';
import { chatMemoryDev } from './scripts/chat-memory-dev.mjs';

function localPdf() {
  return { name: 'local-pdf', configureServer(server) {
    server.middlewares.use('/api/render', async (req, res) => {
      if (req.method !== 'POST') { res.statusCode = 405; res.end(); return; }
      let dir;
      try {
        let body = '';
        for await (const chunk of req) { body += chunk; if (body.length > 20000000) throw Error('Document too large'); }
        const { source, logo, images } = JSON.parse(body);
        const target = execFileSync('rustc', ['-vV'], {encoding:'utf8'}).match(/host: (.+)/)?.[1];
        const bin = resolve('src-tauri/binaries', 'typst-' + target + (target?.includes('windows') ? '.exe' : ''));
        dir = await mkdtemp(join(tmpdir(), 'folio-'));
        await writeFile(join(dir, 'document.typ'), source);
        if (logo) await writeFile(join(dir, 'logo.png'), Buffer.from(logo));
        for (const image of images || []) {
          if (!image || typeof image.name !== 'string' || image.name.length > 60 || !/^[a-z0-9._-]+$/i.test(image.name)) throw Error('Invalid image name');
          if (!Array.isArray(image.bytes) || image.bytes.length > 8_000_000) throw Error('Image is too large');
          await writeFile(join(dir, image.name), Buffer.from(image.bytes));
        }
        await new Promise((ok, fail) => execFile(bin, ['compile', '--font-path', resolve('src-tauri/fonts'), join(dir,'document.typ'), join(dir,'document.pdf')], e => e ? fail(e) : ok()));
        res.setHeader('Content-Type', 'application/pdf'); res.end(await readFile(join(dir, 'document.pdf')));
      } catch (e) { res.statusCode = 500; res.end('تعذر إنشاء PDF. شغّل bun run setup وتأكد من تثبيت Typst. ' + e.message); }
      finally { if (dir) await rm(dir, {recursive:true, force:true}); }
    });
  }};
}
export default defineConfig({
  cacheDir: 'node_modules/.vite-folio',
  plugins: [react(), tailwindcss(), localPdf(), nousDev(), chatMemoryDev()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('/node_modules/')) return;
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react-vendor';
          if (/\/node_modules\/(motion|motion-dom|motion-utils)\//.test(id)) return 'motion-vendor';
          if (/\/node_modules\/(?:@radix-ui|@floating-ui)\//.test(id)) return 'ui-vendor';
        },
      },
    },
  },
  server: {
    port: 1420,
    strictPort: true,
    watch: { ignored: ['**/src-tauri/**', '**/dist/**', '**/*.log'] }
  },
  clearScreen: false
});
