import { createServer } from 'vite';
import { parseHTML } from 'linkedom';
import { execFileSync } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const {window} = parseHTML('<html><body></body></html>');
globalThis.Node = window.Node;
globalThis.Element = window.Element;
globalThis.DOMParser = class {
  parseFromString(html) { return parseHTML('<html><body>' + html + '</body></html>').document; }
};
const target = process.env.TYPST_BIN ? '' : execFileSync('rustc', ['-vV'], {encoding:'utf8'}).match(/host: (.+)/)?.[1];
const typst = process.env.TYPST_BIN || resolve('src-tauri/binaries', 'typst-' + target + (target?.includes('windows') ? '.exe' : ''));
const dir = await mkdtemp(join(tmpdir(), 'folio-block-test-'));
const vite = await createServer({configFile:false, cacheDir:'node_modules/.vite-block-test',
  optimizeDeps:{noDiscovery:true, include:[]}, server:{middlewareMode:true, watch:null}, appType:'custom'});
const style = value => ' data-pdf-style="' + JSON.stringify(value).replaceAll('"', '&quot;') + '"';
try {
  const {typstSource} = await vite.ssrLoadModule('/src/templates/report.ts');
  const content = '<h1' + style({color:'#e03040', size:20, align:'center', background:'#e6f0ef', spacing:10}) +
    '>Styled heading</h1><p>Before break</p><table' + style({background:'#205eaa', color:'#ffffff', align:'center'}) +
    '><tbody><tr><th>Column</th></tr><tr><td>Value</td></tr></tbody></table>' +
    '<p' + style({align:'justify'}) + '>Justified paragraph with enough text to exercise paragraph alignment.</p>' +
    '<hr data-pdf-break="true"><p' + style({color:'#e03040', size:16}) + '>After break</p>';
  const check = `import fitz,sys
with fitz.open(sys.argv[1]) as doc:
    pages = [p.get_text() for p in doc]
    before = next(i for i,s in enumerate(pages) if 'Before break' in s)
    after = next(i for i,s in enumerate(pages) if 'After break' in s)
    assert after > before, pages
    spans = [s for p in doc for b in p.get_text('dict')['blocks'] if 'lines' in b for l in b['lines'] for s in l['spans']]
    assert any('Styled heading' in s['text'] and s['color'] == 0xe03040 and abs(s['size']-20)<0.1 for s in spans), spans
    assert any('After break' in s['text'] and s['color'] == 0xe03040 and abs(s['size']-16)<0.1 for s in spans), spans
    fills = [d['fill'] for p in doc for d in p.get_drawings() if d['fill']]
    assert any(max(abs(a-b) for a,b in zip(f, (32/255,94/255,170/255))) < 0.01 for f in fills), fills
    assert any('Column' in s['text'] and s['color'] == 0xffffff for s in spans), spans
`;
  for (const template of ['plain', 'mhd', 'tidal']) {
    const source = join(dir, template + '.typ'), pdf = join(dir, template + '.pdf');
    await writeFile(source, typstSource({id:'test', title:'Test', content, updatedAt:0, template,
      cover:{title:'Test cover', brand:'', website:'', subtitle:''}}, false));
    execFileSync(typst, ['compile', '--font-path', resolve('src-tauri/fonts'), source, pdf], {stdio:'pipe'});
    execFileSync(process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'), ['-c', check, pdf]);
    console.log(template + ' block styles and page break passed');
  }
} finally {
  await vite.close();
  await rm(dir, {recursive:true, force:true});
}

