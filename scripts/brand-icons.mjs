import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const output = mkdtempSync(join(tmpdir(), 'folio-icons-'));
try {
  execFileSync(process.execPath, [resolve(root, 'node_modules/@tauri-apps/cli/tauri.js'),
    'icon', resolve(root, 'assets/brand/folio-icon.svg'), '--output', output], { stdio: 'inherit' });
  for (const name of ['128x128.png', 'icon.ico', 'icon.icns']) {
    copyFileSync(join(output, name), resolve(root, 'src-tauri/icons', name));
  }
  for (const target of ['public/folio-icon.png', 'src/assets/folio-icon.png']) {
    copyFileSync(join(output, 'icon.png'), resolve(root, target));
  }
} finally {
  rmSync(output, { recursive: true, force: true });
}
