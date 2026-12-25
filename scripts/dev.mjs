import { existsSync } from 'node:fs';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import net from 'node:net';

const root = resolve(import.meta.dirname, '..');
process.chdir(root);
const bun = process.execPath;
const DEV_PORT = 1420;
function run(args) {
  const result = spawnSync(bun, args, { cwd: root, stdio: 'inherit' });
  if (result.error || result.status !== 0) {
    console.error(result.error?.message || 'Development setup failed.');
    process.exit(result.status || 1);
  }
}

function portInUse(port) {
  return new Promise(done => {
    const socket = net.connect({ port, host: '127.0.0.1' });
    socket.once('connect', () => { socket.destroy(); done(true); });
    socket.once('error', () => done(false));
  });
}

function listenerPids(port) {
  if (process.platform === 'win32') {
    const out = execFileSync('netstat', ['-ano', '-p', 'tcp'], { encoding: 'utf8' });
    const pids = new Set();
    for (const line of out.split(/\r?\n/)) {
      const parts = line.trim().split(/\s+/);
      if (parts.length >= 5 && parts[3] === 'LISTENING' && parts[1].endsWith(':' + port)) pids.add(parts[4]);
    }
    return [...pids];
  }
  try {
    const out = execFileSync('lsof', ['-ti', `tcp:${port}`, '-sTCP:LISTEN'], { encoding: 'utf8' });
    return out.split(/\s+/).filter(Boolean);
  } catch {
    return [];
  }
}

function processCommand(pid) {
  if (process.platform === 'win32') {
    const out = execFileSync('powershell', ['-NoProfile', '-Command',
      `(Get-CimInstance Win32_Process -Filter "ProcessId = ${pid}").CommandLine`], { encoding: 'utf8' });
    return out.trim();
  }
  try {
    return execFileSync('ps', ['-p', pid, '-o', 'command='], { encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
}

function killTree(pid) {
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    try { process.kill(Number(pid), 'SIGKILL'); } catch {}
  }
}

// A previous dev session killed abruptly can leave Vite holding the dev port.
async function freeDevPort() {
  if (!(await portInUse(DEV_PORT))) return;
  const stale = listenerPids(DEV_PORT).filter(pid => {
    const command = processCommand(pid).toLowerCase();
    return command.includes('vite') && command.includes(root.toLowerCase());
  });
  if (stale.length === 0) {
    console.error(`Port ${DEV_PORT} is already in use by another process. Stop it, then run "bun run dev" again.`);
    process.exit(1);
  }
  for (const pid of stale) {
    console.log(`Stopping stale Vite dev server on port ${DEV_PORT} (PID ${pid}).`);
    killTree(pid);
  }
  for (let attempt = 0; attempt < 50; attempt++) {
    if (!(await portInUse(DEV_PORT))) return;
    await new Promise(wait => setTimeout(wait, 100));
  }
  console.error(`Port ${DEV_PORT} is still in use after stopping the stale dev server.`);
  process.exit(1);
}
if (!existsSync(resolve('node_modules/@tauri-apps/cli/package.json')) ||
    !existsSync(resolve('node_modules/vite/package.json'))) {
  run(['install']);
}
// Setup skips the download when the host compiler is already present.
run(['scripts/setup.mjs']);
await freeDevPort();
const child = spawn(bun, ['run', 'desktop:raw'], { cwd: root, stdio: 'inherit' });
child.on('error', error => { console.error(error.message); process.exitCode = 1; });
child.on('exit', code => { process.exitCode = code ?? 1; });
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => { child.kill(signal); });
}
