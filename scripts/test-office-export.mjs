// Verifies Word and Excel export end to end: builds real .docx/.xlsx files from
// every template, reads the workbooks back with ExcelJS and checks formulas.
import { createServer } from 'vite';
import ExcelJS from 'exceljs';
const { Workbook } = ExcelJS;
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const dir = await mkdtemp(join(tmpdir(), 'folio-office-test-'));
const vite = await createServer({ configFile: false, cacheDir: 'node_modules/.vite-office-test',
  optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null }, appType: 'custom' });

const colIndex = letters => [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
const at = (sheet, ref) => {
  const match = ref.match(/^([A-Z]+)(\d+)$/);
  return evaluateSheet(sheet)[Number(match[2]) - 1][colIndex(match[1])];
};
const withCell = (sheet, r, c, v) => ({ ...sheet, rows: sheet.rows.map((row, ri) =>
  ri === r ? row.map((cell, ci) => ci === c ? { ...cell, v } : cell) : row) });

let evaluateSheet;
let checks = 0;
try {
  const { wordTemplates, wordFromTemplate, blankWordDocument } = await vite.ssrLoadModule('/src/word/wordTemplates.ts');
  const { buildWordBlob } = await vite.ssrLoadModule('/src/word/wordDocx.ts');
  const { excelTemplates, excelFromTemplate, blankWorkbook } = await vite.ssrLoadModule('/src/excel/excelTemplates.ts');
  const formula = await vite.ssrLoadModule('/src/excel/formula.ts');
  evaluateSheet = formula.evaluateSheet;
  const { buildExcelBlob } = await vite.ssrLoadModule('/src/excel/excelXlsx.ts');
  const { insertDataRow, lastDataRow } = await vite.ssrLoadModule('/src/excel/excelTypes.ts');

  // Word: every template exports a valid zip package with a main document.
  for (const tpl of wordTemplates) {
    const blob = await buildWordBlob(wordFromTemplate(tpl.id), tpl.label);
    const buffer = Buffer.from(await blob.arrayBuffer());
    assert(buffer.length > 8000, tpl.id + ': docx too small (' + buffer.length + ')');
    assert.equal(buffer.subarray(0, 2).toString(), 'PK', tpl.id + ': not a zip package');
    assert(buffer.includes(Buffer.from('word/document.xml')), tpl.id + ': missing word/document.xml');
    assert(buffer.includes(Buffer.from('word/styles.xml')), tpl.id + ': missing word/styles.xml');
    await writeFile(join(dir, tpl.id + '.docx'), buffer);
    checks++;
  }
  const blankDoc = await buildWordBlob(blankWordDocument('مستند فارغ'), 'مستند فارغ');
  assert(blankDoc.size > 3000, 'blank docx too small');
  checks++;

  // Excel: every workbook exports, loads back in ExcelJS with formulas and merges.
  const allExcel = [...excelTemplates, { id: 'blank', label: 'Blank' }];
  for (const tpl of allExcel) {
    const wb = tpl.id === 'blank' ? blankWorkbook('جدول جديد') : excelFromTemplate(tpl.id);
    const blob = await buildExcelBlob(wb);
    const buffer = Buffer.from(await blob.arrayBuffer());
    assert.equal(buffer.subarray(0, 2).toString(), 'PK', tpl.id + ': xlsx not a zip package');
    await writeFile(join(dir, tpl.id + '.xlsx'), buffer);
    const read = new Workbook();
    await read.xlsx.load(buffer);
    assert.equal(read.worksheets.length, wb.sheets.length, tpl.id + ': sheet count');
    const ws = read.worksheets[0];
    assert(ws.rowCount >= wb.sheets[0].rows.length - 1, tpl.id + ': exported rows');
    const expectedMerges = (wb.sheets[0].merges || []).length;
    const merges = ws.model.merges || [];
    assert.equal(merges.length, expectedMerges, tpl.id + ': merged ranges');
    // Formulas survive the round trip as real Excel formulas.
    let formulas = 0;
    ws.eachRow(row => row.eachCell(cell => {
      const value = cell.value;
      if (value && typeof value === 'object' && 'formula' in value) formulas++;
    }));
    assert(formulas > 0, tpl.id + ': no formulas exported');
    checks++;
  }

  // Formula results in the preview engine.
  const budget = excelFromTemplate('budget').sheets[0];
  assert.equal(at(budget, 'D5'), 0); assert.equal(at(budget, 'D6'), 150); assert.equal(at(budget, 'D8'), -60);
  assert.ok(Math.abs(at(budget, 'E6') - 1650 / 1800) < 1e-9);
  assert.equal(at(budget, 'B11'), 10200); assert.equal(at(budget, 'C11'), 10110);
  assert.equal(at(budget, 'D11'), 90); assert.ok(Math.abs(at(budget, 'E11') - 10110 / 10200) < 1e-9);
  const invoice = excelFromTemplate('invoice').sheets[0];
  assert.equal(at(invoice, 'E11'), 6500); assert.equal(at(invoice, 'E13'), 3000);
  assert.equal(at(invoice, 'E15'), 15200); assert.equal(at(invoice, 'E16'), 2280); assert.equal(at(invoice, 'E17'), 17480);
  const expenses = excelFromTemplate('expenses').sheets[0];
  assert.equal(at(expenses, 'A4'), 8465); assert.equal(at(expenses, 'C4'), 8);
  assert.ok(Math.abs(at(expenses, 'D4') - 8465 / 8) < 1e-9); assert.equal(at(expenses, 'E15'), 8465);
  const plan = excelFromTemplate('plan').sheets[0];
  assert.ok(Math.abs(at(plan, 'F12') - 2.55 / 7) < 1e-9);
  const dash = excelFromTemplate('dashboard').sheets[0];
  assert.equal(at(dash, 'A4'), 877000); assert.equal(at(dash, 'C4'), 363500);
  assert.equal(at(dash, 'F4'), 1084); assert.equal(at(dash, 'B13'), 877000);
  assert.ok(Math.abs(at(dash, 'D4') - 363500 / 877000) < 1e-9);
  assert.equal(at(dash, 'C13'), 513500); assert.equal(at(dash, 'D13'), 363500);
  assert.equal(at(dash, 'C7'), 74000); assert.equal(at(dash, 'D7'), 46000); assert.ok(Math.abs(at(dash, 'E7') - 46000 / 120000) < 1e-9);
  checks += 6;

  // Read back a formula cell from the exported invoice file.
  const invFile = new Workbook();
  await invFile.xlsx.load(await (await buildExcelBlob(excelFromTemplate('invoice'))).arrayBuffer());
  const grand = invFile.worksheets[0].getCell('E17').value;
  assert.equal(grand.formula, 'SUM(E11:E14)*1.15');
  assert.equal(grand.result, 17480);
  checks++;

  // Adding a row keeps totals valid and excludes the total row (no circular refs).
  const expAdded = insertDataRow(expenses, lastDataRow(expenses));
  assert.equal(lastDataRow(expAdded), 14);
  assert.equal(at(expAdded, 'A4'), 8465); assert.equal(at(expAdded, 'E16'), 8465);
  const expFilled = withCell(expAdded, 14, 4, 100);
  assert.equal(at(expFilled, 'E16'), 8565); assert.equal(at(expFilled, 'A4'), 8565);
  assert.equal(at(expFilled, 'C4'), 9); assert.ok(Math.abs(at(expFilled, 'D4') - 8565 / 9) < 1e-9);

  const budAdded = insertDataRow(budget, lastDataRow(budget));
  const budFilled = withCell(withCell(budAdded, 10, 1, 100), 10, 2, 30);
  assert.equal(at(budFilled, 'D11'), 70); assert.equal(at(budFilled, 'B12'), 10300);
  assert.equal(at(budFilled, 'C12'), 10140); assert.equal(at(budFilled, 'D12'), 160);
  assert.equal(budAdded.rows[10][3].v, '=B11-C11');

  const invAdded = insertDataRow(invoice, lastDataRow(invoice));
  assert.equal(invAdded.rows[14][4].v, '=C15*D15');
  const invFilled = withCell(withCell(invAdded, 14, 2, 3), 14, 3, 1000);
  assert.equal(at(invFilled, 'E15'), 3000); assert.equal(at(invFilled, 'E16'), 18200);
  assert.equal(at(invFilled, 'E17'), 2730); assert.equal(at(invFilled, 'E18'), 20930);

  const planAdded = insertDataRow(plan, lastDataRow(plan));
  const planFilled = withCell(planAdded, 10, 5, 0.5);
  assert.ok(Math.abs(at(planFilled, 'F13') - 3.05 / 8) < 1e-9);

  const dashAdded = insertDataRow(dash, lastDataRow(dash));
  const dashFilled = withCell(withCell(withCell(dashAdded, 12, 0, 'يوليو'), 12, 1, 50000), 12, 2, 20000);
  assert.equal(at(dashFilled, 'A4'), 927000); assert.equal(at(dashFilled, 'C4'), 393500);
  assert.equal(at(dashFilled, 'D13'), 30000); assert.equal(at(dashFilled, 'B14'), 927000);
  assert.equal(at(dashFilled, 'C14'), 533500);

  // Ledger: running balance, totals and row insertion.
  const ledger = excelFromTemplate('ledger').sheets[0];
  assert.equal(at(ledger, 'F5'), 12000); assert.equal(at(ledger, 'F6'), 18500);
  assert.equal(at(ledger, 'F7'), 14000); assert.equal(at(ledger, 'F8'), 13725);
  assert.equal(at(ledger, 'F11'), 22125); assert.equal(at(ledger, 'D12'), 27700);
  assert.equal(at(ledger, 'E12'), 5575); assert.equal(at(ledger, 'F12'), 22125);
  const ledgerAdded = insertDataRow(ledger, lastDataRow(ledger));
  assert.equal(ledgerAdded.rows[11][5].v, '=F11+D12-E12');
  assert.equal(ledgerAdded.rows[12][3].v, '=SUM(D5:D12)');
  assert.equal(ledgerAdded.rows[12][5].v, '=D13-E13');
  const ledgerFilled = withCell(ledgerAdded, 11, 3, 1000);
  assert.equal(at(ledgerFilled, 'F12'), 23125); assert.equal(at(ledgerFilled, 'D13'), 28700);
  assert.equal(at(ledgerFilled, 'F13'), 23125);

  // Night Ops: neon KPI board and team table stay live after adding a row.
  const night = excelFromTemplate('nightops').sheets[0];
  assert.equal(at(night, 'B4'), 167); assert.equal(at(night, 'C4'), 21);
  assert.equal(at(night, 'D4'), 50); assert.equal(at(night, 'F4'), 6);
  assert.ok(Math.abs(at(night, 'E4') - 146 / 167) < 1e-9);
  const nightAdded = insertDataRow(night, lastDataRow(night));
  const nightFilled = withCell(withCell(withCell(nightAdded, 13, 1, 'فريق جديد'), 13, 2, 10), 13, 3, 1);
  assert.equal(at(nightFilled, 'B4'), 177); assert.equal(at(nightFilled, 'C4'), 22);
  assert.equal(at(nightFilled, 'F4'), 7); assert.equal(at(nightFilled, 'C15'), 177);
  assert.equal(at(nightFilled, 'D15'), 22);

  // Launch Planner: bento KPI cards and progress average.
  const bento = excelFromTemplate('bento').sheets[0];
  assert.equal(at(bento, 'B4'), 85000); assert.equal(at(bento, 'F4'), 5);
  assert.ok(Math.abs(at(bento, 'D4') - 0.51) < 1e-9);
  assert.ok(Math.abs(at(bento, 'E13') - 0.51) < 1e-9);
  const bentoAdded = insertDataRow(bento, lastDataRow(bento));
  const bentoFilled = withCell(withCell(bentoAdded, 12, 1, 'مهمة جديدة'), 12, 4, 0.5);
  assert.equal(at(bentoFilled, 'F4'), 6);
  assert.ok(Math.abs(at(bentoFilled, 'D4') - 3.05 / 6) < 1e-9);
  assert.ok(Math.abs(at(bentoFilled, 'E14') - 3.05 / 6) < 1e-9);

  // Paper color is painted into the exported workbook (non-white designs).
  const ledgerFile = new Workbook();
  await ledgerFile.xlsx.load(await (await buildExcelBlob(excelFromTemplate('ledger'))).arrayBuffer());
  assert.equal(ledgerFile.worksheets[0].getCell('A3').fill.fgColor.argb, 'FFF7F4EC');
  const nightFile = new Workbook();
  await nightFile.xlsx.load(await (await buildExcelBlob(excelFromTemplate('nightops'))).arrayBuffer());
  assert.equal(nightFile.worksheets[0].getCell('A2').fill.fgColor.argb, 'FF0B0F14');
  checks += 2;

  const blank = blankWorkbook('جدول').sheets[0];
  const blankAdded = insertDataRow(blank, lastDataRow(blank));
  const blankFilled = withCell(withCell(blankAdded, 8, 1, 4), 8, 2, 25);
  assert.equal(at(blankFilled, 'C10'), 25); assert.equal(at(blankFilled, 'B10'), 4);
  assert.equal(blankAdded.rows.length, blank.rows.length + 1);
  checks += 6;

  console.log('Office export checks passed: ' + checks + ' assertions across ' + wordTemplates.length + ' Word templates and ' + allExcel.length + ' Excel workbooks.');
  console.log('Sample files: ' + dir);
} finally {
  await vite.close();
  if (!process.env.KEEP_OFFICE_TEST) await rm(dir, { recursive: true, force: true });
}
