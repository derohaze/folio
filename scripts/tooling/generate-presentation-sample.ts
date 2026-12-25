import {execFileSync} from 'node:child_process';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {resolve, join} from 'node:path';
import ExcelJS from 'exceljs';
import {importWorkbook, makeSource} from '../../src/presentation/source';
import {createDeck} from '../../src/presentation/generate';
import {applyCommand, nextBatch} from '../../src/presentation/deck';
import {localChartProposal} from '../../src/presentation/agent';
import {buildPptx, deckTypst} from '../../src/presentation/export';

const dir = resolve('docs/verification/presentation');
await mkdir(dir,{recursive:true});
const wb = new ExcelJS.Workbook(), sheet = wb.addWorksheet('المبيعات');
sheet.addRows([['الربع','المبيعات'],['الربع الأول',100],['الربع الثاني',120],['الربع الثالث',90],['الربع الرابع',150]]);
const bytes = await wb.xlsx.writeBuffer();
const book = await importWorkbook(new File([bytes as BlobPart],'Sales.xlsx'));
const source = makeSource(book,'المبيعات',1,2,2,5,'');
const logo = await readFile(resolve('src/assets/folio-icon.png'));
const logoData = 'data:image/png;base64,' + logo.toString('base64');
// The logo's dominant color, quantized as in readLogo.
let deck = createDeck(source,{title:'تقرير المبيعات السنوي',language:'ar',count:12,logo:logoData,accent:'#6060e0'});
while (deck.generation) deck = nextBatch(deck);
const slide = deck.slides.find(s => s.elements.some(e => e.type === 'chart'))!;
const chart = slide.elements.find(e => e.type === 'chart')!;
deck = applyCommand(deck,localChartProposal(deck,slide.id,chart.id,'خلّيه أعمدة وغيّر لون الربع الرابع إلى الأخضر')).deck;
// The fixture uses a named color that the local parser recognizes.
await writeFile(join(dir,'Sales.xlsx'),Buffer.from(bytes as ArrayBuffer));
await writeFile(join(dir,'logo.png'),logo);
await writeFile(join(dir,'instructions.txt'),'أنشئ عرضًا عربيًا من 12 شريحة عن المبيعات مع رسم قابل للتعديل.');
await writeFile(join(dir,'Sales.pptx'),Buffer.from(await (await buildPptx(deck)).arrayBuffer()));
await writeFile(join(dir,'Sales.typ'),deckTypst(deck));
const target = execFileSync('rustc',['-vV'],{encoding:'utf8'}).match(/host: (.+)/)?.[1];
const typst = process.env.TYPST_BIN || resolve('src-tauri/binaries','typst-' + target + (target?.includes('windows') ? '.exe' : ''));
execFileSync(typst,['compile','--font-path',resolve('src-tauri/fonts'),join(dir,'Sales.typ'),join(dir,'Sales.pdf')],{stdio:'pipe'});
console.log('Presentation samples written to ' + dir);
