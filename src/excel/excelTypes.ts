// Structured Excel workbooks. Sheets are edited in a grid and previewed as a
// painted spreadsheet; the same data is exported to a real .xlsx file.
export type ExcelFont = 'sans' | 'serif';
export const excelStyleNames = [
  'title', 'subtitle', 'section', 'header',
  'cell', 'cellAlt', 'strong', 'int', 'intAlt', 'money', 'moneyAlt', 'percent', 'percentAlt',
  'input', 'inputAlt', 'totalLabel', 'totalNum', 'totalInt', 'totalPct', 'grandLabel', 'grandNum',
  'note', 'badgeGood', 'badgeWarn', 'badgeInfo',
  'kpiLabel', 'kpiMoney', 'kpiInt', 'kpiPercent', 'spacer',
] as const;
export type ExcelStyleName = typeof excelStyleNames[number];
export type ExcelCell = { v?: string | number; s?: ExcelStyleName };
export type ExcelMerge = { r: number; c: number; rs: number; cs: number };
export type ExcelSheetImage = { id: string; src: string; width: number; height: number };
export type ExcelSheet = {
  name: string;
  columns: number[];
  rowHeights?: Record<number, number>;
  rows: ExcelCell[][];
  merges?: ExcelMerge[];
  images?: ExcelSheetImage[];
  freezeRows?: number;
};
export type ExcelSkin = 'classic' | 'editorial' | 'ledger' | 'bold' | 'neon';
export type ExcelWorkbook = { themeId: string; accent?: string; font?: ExcelFont; paper?: string; sheets: ExcelSheet[] };
export type ExcelDesign = {
  id: string; label: string; description: string; accent: string; secondary: string; ink: string; font: ExcelFont;
  skin?: ExcelSkin; paper?: string;
};
export type ExcelTemplate = ExcelDesign & { sheets: ExcelSheet[] };

export const DATA_STYLES: ExcelStyleName[] = [
  'cell', 'cellAlt', 'int', 'intAlt', 'money', 'moneyAlt', 'percent', 'percentAlt', 'input', 'inputAlt',
];

export function cloneSheet(sheet: ExcelSheet): ExcelSheet {
  return JSON.parse(JSON.stringify(sheet)) as ExcelSheet;
}

export function cloneSheets(sheets: ExcelSheet[]): ExcelSheet[] {
  return sheets.map(cloneSheet);
}

export function isFormula(value: ExcelCell['v']): value is string {
  return typeof value === 'string' && value.trim().startsWith('=');
}

export function parseCellInput(text: string): string | number | undefined {
  const value = text.trim();
  if (!value) return undefined;
  if (value.startsWith('=')) return value;
  if (/^-?\d+(\.\d+)?$/.test(value)) return Number(value);
  return text;
}

export function colToLetter(col: number): string {
  let n = col + 1, out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

export function letterToCol(letters: string): number {
  let n = 0;
  for (const ch of letters.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

export function cellRef(r: number, c: number): string {
  return colToLetter(c) + String(r + 1);
}

// Rewrites cell references after one row is inserted at `insertedRow` (1-based).
// Ranges that ended right above the insertion point grow to include the new row.
export function shiftFormulaRows(formula: string, insertedRow: number): string {
  const pattern = /\b([A-Za-z]{1,3})(\d{1,7})(?::([A-Za-z]{1,3})(\d{1,7}))?\b/g;
  return formula.replace(pattern, (_match, left: string, first: string, right?: string, second?: string) => {
    const r1 = Number(first);
    if (right !== undefined && second !== undefined) {
      const r2 = Number(second);
      const n1 = r1 >= insertedRow ? r1 + 1 : r1;
      const n2 = r2 >= insertedRow ? r2 + 1 : r2 === insertedRow - 1 ? r2 + 1 : r2;
      return left + n1 + ':' + right + n2;
    }
    return left + (r1 >= insertedRow ? r1 + 1 : r1);
  });
}

// Returns the sheet with one blank styled data row inserted below `afterRow`.
// Row-local formulas move to the new row and totals keep covering it.
export function insertDataRow(sheet: ExcelSheet, afterRow: number): ExcelSheet {
  const sourceRow = sheet.rows[afterRow] || [];
  const toRow = afterRow + 2;
  const newRow: ExcelCell[] = Array.from({ length: sheet.columns.length }, (_, c) => {
    const source = sourceRow[c] || {};
    let value: ExcelCell['v'];
    if (isFormula(source.v)) {
      value = source.v.replace(/\b([A-Za-z]{1,3})(\d{1,7})\b/g, (_match, letters: string, digits: string) =>
        letters + (Number(digits) + 1));
    }
    return value === undefined ? { s: source.s } : { s: source.s, v: value };
  });
  const rows = sheet.rows.map(row => row.map(cell => isFormula(cell.v)
    ? { ...cell, v: shiftFormulaRows(cell.v, toRow) } : cell));
  rows.splice(afterRow + 1, 0, newRow);
  const merges = (sheet.merges || []).map(m => {
    if (m.r > afterRow) return { ...m, r: m.r + 1 };
    if (m.r + m.rs - 1 > afterRow) return { ...m, rs: m.rs + 1 };
    return m;
  });
  const rowHeights: Record<number, number> = {};
  for (const [key, value] of Object.entries(sheet.rowHeights || {})) {
    const row = Number(key);
    rowHeights[row > afterRow ? row + 1 : row] = value;
  }
  const freezeRows = sheet.freezeRows && sheet.freezeRows > afterRow ? sheet.freezeRows + 1 : sheet.freezeRows;
  return { ...sheet, rows, merges, rowHeights, freezeRows };
}

// Finds the last editable table row (rows with data styles) so a new row is
// inserted above totals and notes instead of after them.
export function lastDataRow(sheet: ExcelSheet): number {
  for (let r = sheet.rows.length - 1; r >= 0; r--) {
    const row = sheet.rows[r];
    if (!row) continue;
    if (row.some(cell => cell?.s && DATA_STYLES.includes(cell.s))) return r;
  }
  return Math.max(0, sheet.rows.length - 1);
}
