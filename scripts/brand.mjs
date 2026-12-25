// Single source of truth for the brand. Edit brand.json, then run `bun run brand`
// (build and dev scripts run it automatically) to update every place below.
// What it updates:
//   package.json              name
//   src-tauri/Cargo.toml      [package] name (the .exe name) and version
//   src-tauri/tauri.conf.json productName, mainBinaryName, identifier, version,
//                             window title, bundle.publisher
//   index.html                <title> and the application-name meta tag
//   src/brand.ts              brand object used by the interface
// The installer name, install folder, shortcuts, uninstall entry and installer
// text all come from these values at build time.
// Notes: identifier is the app's unique ID and names the data folder. Changing
// it starts a fresh data folder; documents in the old folder stay there.
// Run `npm run brand:icons` to regenerate icons from assets/brand/folio-icon.svg.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const file = path => resolve(root, path);
const brand = JSON.parse(readFileSync(file('brand.json'), 'utf8'));

for (const key of ['name', 'slug', 'identifier', 'publisher', 'version']) {
  if (typeof brand[key] !== 'string' || !brand[key].trim()) throw new Error(`brand.json: "${key}" must be text`);
}
if (!/^[a-z0-9][a-z0-9-]*$/.test(brand.slug)) throw new Error('brand.json: "slug" uses lowercase letters, digits and dashes only');
if (!/^\d+\.\d+\.\d+$/.test(brand.version)) throw new Error('brand.json: "version" must look like 1.2.3');

// package.json
const pkg = JSON.parse(readFileSync(file('package.json'), 'utf8'));
pkg.name = brand.slug;
writeFileSync(file('package.json'), JSON.stringify(pkg, null, 2) + '\n');

// src-tauri/Cargo.toml: only the [package] section
const cargoPath = file('src-tauri/Cargo.toml');
const cargo = readFileSync(cargoPath, 'utf8').split(/\r?\n/);
let inPackage = false;
const updatedCargo = cargo.map(line => {
  if (/^\s*\[/.test(line)) inPackage = line.trim() === '[package]';
  if (!inPackage) return line;
  if (/^\s*name\s*=/.test(line)) return `name = "${brand.slug}"`;
  if (/^\s*version\s*=/.test(line)) return `version = "${brand.version}"`;
  return line;
});
writeFileSync(cargoPath, updatedCargo.join('\n'));

// src-tauri/tauri.conf.json
const confPath = file('src-tauri/tauri.conf.json');
const conf = JSON.parse(readFileSync(confPath, 'utf8'));
conf.productName = brand.name;
conf.version = brand.version;
conf.identifier = brand.identifier;
conf.mainBinaryName = brand.slug;
conf.app.windows[0].title = brand.name;
conf.bundle.publisher = brand.publisher;
writeFileSync(confPath, JSON.stringify(conf, null, 2) + '\n');

// index.html
const htmlPath = file('index.html');
let html = readFileSync(htmlPath, 'utf8');
html = html.replace(/<title>[^<]*<\/title>/, `<title>${brand.name}</title>`);
html = html.replace(/<meta name="application-name" content="[^"]*"/, `<meta name="application-name" content="${brand.name}"`);
writeFileSync(htmlPath, html);

// src/brand.ts
writeFileSync(file('src/brand.ts'),
  '// Generated from brand.json by scripts/brand.mjs. Do not edit by hand.\n' +
  `export const brand = { name: ${JSON.stringify(brand.name)}, slug: ${JSON.stringify(brand.slug)}, version: ${JSON.stringify(brand.version)} } as const;\n`);

console.log(`Brand applied: ${brand.name} (${brand.slug}) ${brand.version}`);
