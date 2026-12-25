import { createServer } from 'vite';
import { parseHTML } from 'linkedom';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, copyFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// Run locally after installing Typst and Python's PyMuPDF package.
const {window} = parseHTML('<html><body></body></html>');
globalThis.Node = window.Node;
globalThis.Element = window.Element;
globalThis.DOMParser = class {
  parseFromString(html) { return parseHTML('<html><body>' + html + '</body></html>').document; }
};
const target = process.env.TYPST_BIN ? '' : execFileSync('rustc', ['-vV'], {encoding:'utf8'}).match(/host: (.+)/)?.[1];
const typst = process.env.TYPST_BIN || resolve('src-tauri/binaries', `typst-${target}${target?.includes('windows') ? '.exe' : ''}`);
const output = resolve('src/assets/template-previews');
const temp = await mkdtemp(join(tmpdir(), 'folio-templates-'));
const vite = await createServer({configFile:false, cacheDir:'node_modules/.vite-template-previews',
  optimizeDeps:{noDiscovery:true, include:[]}, server:{middlewareMode:true, watch:null}, appType:'custom'});
try {
  const {typstSource} = await vite.ssrLoadModule('/src/templates/report.ts');
  const {templateSample} = await vite.ssrLoadModule('/src/templates/templateSamples.ts');
  const {templateCatalog} = await vite.ssrLoadModule('/src/templates/templateCatalog.ts');
  await mkdir(output, {recursive:true});
  for (const {id} of templateCatalog) {
    const source = join(temp, id + '.typ'), pdf = join(temp, id + '.pdf');
    await writeFile(source, typstSource(templateSample(id), false), 'utf8');
    execFileSync(typst, ['compile', '--font-path', resolve('src-tauri/fonts'), source, pdf], {stdio:'inherit'});
    await copyFile(pdf, join(output, id + '.pdf'));
    const rasterize = `import fitz,sys,pathlib
pdf, folder, name = sys.argv[1:]
folder = pathlib.Path(folder)
for old in folder.glob(name + '-*.png'): old.unlink()
with fitz.open(pdf) as doc:
    for index, page in enumerate(doc):
        page.get_pixmap(matrix=fitz.Matrix(1.6,1.6), alpha=False).save(folder / (name + '-' + str(index+1) + '.png'))`;
    execFileSync(process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'), ['-c',
      rasterize, pdf, output, id], {stdio:'inherit'});
  }
} finally {
  await vite.close();
  await rm(temp, {recursive:true, force:true});
}
