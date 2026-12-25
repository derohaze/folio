import type { DeckSource } from './deck';

const MAX_FILE = 4_000_000;
export type ImportedSheet = {name: string; rows: (string | number | null | {formula: true})[][]};
export type ImportedWorkbook = {name: string; fingerprint: string; original: string; sheets: ImportedSheet[];
  originalFormat?: 'xlsx' | 'csv' | 'txt'};

/** Inspect the ZIP directory before handing an untrusted workbook to ExcelJS. */
export function checkWorkbookArchive(bytes: Uint8Array) {
  if (bytes.length > MAX_FILE || bytes.length < 22) throw Error('Workbook exceeds the 4 MB limit or is invalid.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50 && i + 22 + view.getUint16(i + 20, true) === bytes.length) { end = i; break; }
  }
  if (end < 0 || view.getUint16(end + 4, true) || view.getUint16(end + 6, true)) throw Error('Invalid workbook archive.');
  const count = view.getUint16(end + 10, true);
  let offset = view.getUint32(end + 16, true), total = 0;
  if (!count || count > 3000 || offset >= end) throw Error('Invalid workbook archive.');
  const decoder = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (offset + 46 > end || view.getUint32(offset, true) !== 0x02014b50) throw Error('Invalid workbook directory.');
    const flags = view.getUint16(offset + 8, true), compressed = view.getUint32(offset + 20, true);
    const expanded = view.getUint32(offset + 24, true), nameLength = view.getUint16(offset + 28, true);
    const extra = view.getUint16(offset + 30, true), comment = view.getUint16(offset + 32, true);
    if (offset + 46 + nameLength + extra + comment > end) throw Error('Invalid workbook directory.');
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
    if ((flags & 1) || /(^\/|\\|:|(^|\/)\.\.(\/|$)|vbaProject|externalLinks\/)/i.test(name))
      throw Error('Encrypted, macro-enabled or external-link workbooks are unsupported.');
    total += expanded;
    if (total > 64_000_000 || expanded > 32_000_000 || expanded > Math.max(1, compressed) * 250)
      throw Error('Workbook expands beyond the safe limit.');
    offset += 46 + nameLength + extra + comment;
  }
}
function base64(bytes: Uint8Array) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}
async function fingerprintOf(bytes: Uint8Array) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(bytes).buffer)), b => b.toString(16).padStart(2,'0')).join('');
}
/** Parse delimited UTF-8 data without evaluating formulas or changing the original bytes. */
export function parseDelimited(text: string, delimiter: ',' | ';' | '\t'): string[][] {
  const rows: string[][] = []; let row: string[] = [], field = '', quoted = false, closed = false;
  const pushField = () => { row.push(field); field = ''; closed = false;
    if (row.length > 100) throw Error('Data exceeds the supported row or column limit.'); };
  // Track the maximum width incrementally to keep parsing linear.
  let maxWidth = 0;
  const finishRow = () => { pushField(); maxWidth = Math.max(maxWidth,row.length); rows.push(row); row = [];
    if (rows.length > 10000 || rows.length * maxWidth > 100000) throw Error('Data exceeds the supported row or column limit.'); };
  for (let i=0;i<text.length;i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i+1] === '"') {field += '"'; i++;} else {quoted = false; closed = true;} }
      else field += c;
    } else if (c === delimiter) pushField();
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i+1] === '\n') i++; finishRow(); }
    else if (c === '"' && !field && !closed) quoted = true;
    else { if (closed || c === '"') throw Error('Invalid quoted data.'); field += c; }
  }
  if (quoted) throw Error('Invalid quoted data.');
  if (field || row.length || closed) finishRow();
  return rows;
}
export async function importSourceFile(file: File): Promise<ImportedWorkbook> {
  if (/\.xlsx$/i.test(file.name)) return importWorkbook(file);
  const format = /\.(csv|txt)$/i.exec(file.name)?.[1].toLowerCase() as 'csv'|'txt'|undefined;
  if (!format || file.size > MAX_FILE) throw Error('Choose an XLSX, CSV or tab-separated TXT file up to 4 MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const text = new TextDecoder('utf-8',{fatal:true}).decode(bytes).replace(/^\uFEFF/,'');
  // Prefer the delimiter occurring most often outside quotes in the first record.
  let quoted = false; const counts = {',':0,';':0,'\t':0};
  for (let i=0;i<text.length;i++) {
    const c = text[i];
    if (c === '"') { if (quoted && text[i+1] === '"') i++; else quoted = !quoted; }
    else if (!quoted && (c === '\r' || c === '\n')) break;
    else if (!quoted && (c === ',' || c === ';' || c === '\t')) counts[c]++;
  }
  const delimiter = format === 'txt' ? '\t' : (Object.entries(counts).sort((a,b) => b[1]-a[1])[0][0] as ','|';'|'\t');
  const rows = parseDelimited(text,delimiter);
  if (rows.length < 2 || !rows.some(r => r.length > 1)) throw Error('Choose a table with at least two columns.');
  return {name:file.name,fingerprint:await fingerprintOf(bytes),original:base64(bytes),originalFormat:format,
    sheets:[{name:'Data',rows}]};
}
export async function importWorkbook(file: File): Promise<ImportedWorkbook> {
  if (!/\.xlsx$/i.test(file.name) || file.size > MAX_FILE) throw Error('Choose an XLSX file up to 4 MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  checkWorkbookArchive(bytes);
  const fingerprint = await fingerprintOf(bytes);
  const {default: ExcelJS} = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(bytes.buffer as ArrayBuffer);
  if (!workbook.worksheets.length || workbook.worksheets.length > 30) throw Error('Use a workbook with 1–30 sheets.');
  const sheets = workbook.worksheets.map(sheet => {
    if (sheet.rowCount > 10000 || sheet.columnCount > 100 || sheet.actualRowCount * sheet.actualColumnCount > 100000)
      throw Error('Workbook exceeds the supported row or column limit.');
    const rows: ImportedSheet['rows'] = [];
    sheet.eachRow((row, r) => {
      const cells: ImportedSheet['rows'][number] = [];
      row.eachCell((cell, c) => {
        const v = cell.value;
        cells[c-1] = typeof v === 'number' || typeof v === 'string' ? v :
          v && typeof v === 'object' && ('formula' in v || 'sharedFormula' in v) ? {formula:true} : null;
      });
      rows[r-1] = cells;
    });
    return {name:sheet.name, rows};
  });
  return {name:file.name, fingerprint, original:base64(bytes), sheets};
}
export function makeSource(book: ImportedWorkbook, sheetName: string, labelColumn: number, valueColumn: number,
  firstRow: number, lastRow: number, unit: string): DeckSource {
  const sheet = book.sheets.find(s => s.name === sheetName);
  if (!sheet || ![labelColumn,valueColumn,firstRow,lastRow].every(Number.isInteger) ||
      labelColumn < 1 || valueColumn < 1 || labelColumn === valueColumn ||
      firstRow < 1 || lastRow < firstRow || lastRow - firstRow >= 100) throw Error('Choose a valid range of up to 100 rows.');
  const rows = [];
  for (let r = firstRow; r <= lastRow; r++) {
    const label = sheet.rows[r-1]?.[labelColumn-1], raw = sheet.rows[r-1]?.[valueColumn-1];
    const value = book.originalFormat && book.originalFormat !== 'xlsx' && typeof raw === 'string' &&
      /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw.trim()) ? Number(raw) : raw;
    if ((typeof label !== 'string' && typeof label !== 'number') || String(label).trim() === '' ||
        typeof value !== 'number' || !Number.isFinite(value)) throw Error('Every selected row needs a label and a literal numeric value. Formulas require verified values.');
    rows.push({id:'r' + r, row:r, label:String(label).slice(0,120), value});
  }
  if (rows.length < 2 || new Set(rows.map(r => r.label)).size !== rows.length) throw Error('Choose at least two rows with unique labels.');
  const header = firstRow > 1 ? sheet.rows[firstRow-2]?.[valueColumn-1] : undefined;
  return {fileId:book.fingerprint, fingerprint:book.fingerprint, name:book.name, sheet:sheetName,
    labelColumn, valueColumn, firstRow, lastRow, unit:unit.slice(0,40), rounding:2, rows, original:book.original,
    originalFormat:book.originalFormat, valueLabel:typeof header === 'string' ? header.slice(0,80) : undefined};
}
export async function readLogo(file: File): Promise<{logo: string; accent: string}> {
  if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 2_000_000)
    throw Error('Choose a PNG, JPEG or WebP logo up to 2 MB.');
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d'); if (!ctx) throw Error('Image processing unavailable.');
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const pixels = ctx.getImageData(0,0,canvas.width,canvas.height).data, bins = new Map<string,number>();
    for (let i = 0; i < pixels.length; i += 16) {
      const rgb = [pixels[i],pixels[i+1],pixels[i+2]];
      if (pixels[i+3] < 180 || Math.max(...rgb) - Math.min(...rgb) < 35) continue;
      const key = rgb.map(v => Math.min(255, Math.round(v / 32) * 32).toString(16).padStart(2,'0')).join('');
      bins.set(key, (bins.get(key) || 0) + 1);
    }
    const accent = [...bins.entries()].sort((a,b) => b[1]-a[1])[0]?.[0];
    return {logo:canvas.toDataURL('image/png'), accent:accent ? '#' + accent : '#3158A6'};
  } finally { bitmap.close(); }
}

/** Create a new linked version while retaining the imported workbook bytes. */
export async function editSourceValues(source: DeckSource, values: Record<string,string>): Promise<DeckSource> {
  const rows = source.rows.map(row => {
    const raw = values[row.id] ?? String(row.value);
    if (!raw.trim() || !Number.isFinite(Number(raw))) throw Error('Enter a finite number for every value.');
    return {...row,value:Number(raw)};
  });
  if (rows.every((row,i) => row.value === source.rows[i].value)) return source;
  const encoded = new TextEncoder().encode(source.fileId + ':' + JSON.stringify(rows));
  const fingerprint = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoded)),
    b => b.toString(16).padStart(2,'0')).join('');
  return {...source,rows,fingerprint};
}

/** Export a copy of the imported workbook with the linked numeric cells updated. */
export async function buildSourceCopy(source: DeckSource): Promise<Blob> {
  const raw = Uint8Array.from(atob(source.original),c => c.charCodeAt(0));
  const {default: ExcelJS} = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  if (source.originalFormat && source.originalFormat !== 'xlsx') {
    // The delimited source is preserved separately. The exported copy is an XLSX conversion.
    const file = new File([raw as BlobPart],source.name);
    const imported = await importSourceFile(file);
    const sheet = workbook.addWorksheet(source.sheet);
    sheet.addRows(imported.sheets[0].rows);
  } else {
    checkWorkbookArchive(raw);
    await workbook.xlsx.load(raw.buffer as ArrayBuffer);
  }
  const sheet = workbook.getWorksheet(source.sheet);
  if (!sheet) throw Error('Source sheet is missing.');
  for (const row of source.rows) sheet.getCell(row.row,source.valueColumn).value = row.value;
  const bytes = await workbook.xlsx.writeBuffer();
  return new Blob([bytes as BlobPart], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
