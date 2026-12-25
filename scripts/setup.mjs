import { execFileSync } from 'node:child_process';
import { mkdirSync, existsSync, copyFileSync, chmodSync, mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const target = execFileSync('rustc', ['-vV'], {encoding:'utf8'}).match(/host: (.+)/)?.[1];
if (!target) throw Error('Rust host target not found');
const windows = target.includes('windows'), mac = target.includes('apple-darwin');
if (!windows && !mac) throw Error('Setup supports Windows and macOS');
const dir = resolve('src-tauri/binaries');
const dest = join(dir, `typst-${target}${windows ? '.exe' : ''}`);
if (existsSync(dest)) { console.log('Typst already installed:', dest); process.exit(0); }
const version = '0.13.1';
const asset = `typst-${target}.${windows ? 'zip' : 'tar.xz'}`;
const url = `https://github.com/typst/typst/releases/download/v${version}/${asset}`;
const temp = mkdtempSync(join(tmpdir(), 'folio-typst-'));
try {
  console.log('Downloading', url);
  const archive = join(temp, asset);
  // curl follows GitHub release redirects and uses the platform proxy settings.
  execFileSync('curl', ['-fL', '--retry', '2', url, '-o', archive], {stdio:'inherit'});
  if (windows) execFileSync('powershell', ['-NoProfile','-Command', `$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::ExtractToDirectory('${archive.replaceAll("'","''")}','${temp.replaceAll("'","''")}')`]);
  else execFileSync('tar', ['-xf', archive, '-C', temp]);
  mkdirSync(dir, {recursive:true});
  function findBinary(folder) {
    for (const entry of readdirSync(folder, {withFileTypes:true})) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) { const found = findBinary(path); if (found) return found; }
      else if (entry.name === (windows ? 'typst.exe' : 'typst')) return path;
    }
  }
  const binary = findBinary(temp);
  if (!binary) throw Error('Typst executable not found in archive');
  copyFileSync(binary, dest);
  if (!windows) chmodSync(dest, 0o755);
  console.log('Installed', dest);
} finally { rmSync(temp, {recursive:true, force:true}); }
