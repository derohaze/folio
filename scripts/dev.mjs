import { existsSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
process.chdir(root);
const bun = process.execPath;
function run(args) {
  const result = spawnSync(bun, args, { cwd: root, stdio: 'inherit' });
  if (result.error || result.status !== 0) {
    console.error(result.error?.message || 'Development setup failed.');
    process.exit(result.status || 1);
  }
}
if (!existsSync(resolve('node_modules/@tauri-apps/cli/package.json')) ||
    !existsSync(resolve('node_modules/vite/package.json'))) {
  run(['install']);
}
// Setup skips the download when the host compiler is already present.
run(['scripts/setup.mjs']);
const child = spawn(bun, ['run', 'desktop:raw'], { cwd: root, stdio: 'inherit' });
child.on('error', error => { console.error(error.message); process.exitCode = 1; });
child.on('exit', code => { process.exitCode = code ?? 1; });
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => { child.kill(signal); });
}
