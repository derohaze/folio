import { validHex } from '../word/wordTypes';
import { excelDesign } from './excelTemplates';
import type { ExcelDesign, ExcelFont, ExcelSkin, ExcelStyleName, ExcelWorkbook } from './excelTypes';

export type ExcelTheme = { accent: string; secondary: string; ink: string; font: ExcelFont };
export type ExcelVisual = {
  fill?: string;
  color: string;
  bold?: boolean;
  italic?: boolean;
  size: number;
  align: 'start' | 'center' | 'left';
  format?: 'int' | 'money' | 'percent';
  wrap?: boolean;
  borderBottom?: string;
  borderTop?: string;
};

const clean = (hex: string) => (validHex(hex) ? hex : '#0f766e');

export function mix(hex: string, target: string, amount: number): string {
  const a = clean(hex), b = clean(target);
  return '#' + [1, 3, 5].map(i => {
    const value = Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - amount) + parseInt(b.slice(i, i + 2), 16) * amount);
    return Math.min(255, Math.max(0, value)).toString(16).padStart(2, '0');
  }).join('');
}
const tint = (hex: string, amount: number) => mix(hex, '#ffffff', amount);
const shade = (hex: string, amount: number) => mix(hex, '#000000', amount);
const luma = (hex: string) => {
  const h = clean(hex);
  return 0.299 * parseInt(h.slice(1, 3), 16) + 0.587 * parseInt(h.slice(3, 5), 16) + 0.114 * parseInt(h.slice(5, 7), 16);
};
const onColor = (hex: string) => (luma(hex) > 155 ? '#111111' : '#ffffff');

export function excelPaper(design: ExcelDesign): string {
  return validHex(design.paper || '') ? design.paper! : '#ffffff';
}

export function resolveExcelTheme(workbook: Pick<ExcelWorkbook, 'themeId' | 'accent' | 'font' | 'paper'>) {
  const base = excelDesign(workbook.themeId);
  const design: ExcelDesign = validHex(workbook.paper || '') ? { ...base, paper: workbook.paper } : base;
  return {
    design,
    accent: validHex(workbook.accent) ? workbook.accent! : design.accent,
    font: (workbook.font || design.font) as ExcelFont,
  };
}

export function excelVisual(style: ExcelStyleName | undefined, design: ExcelDesign, accentOverride?: string): ExcelVisual {
  const A = validHex(accentOverride) ? accentOverride! : design.accent;
  const K = design.ink;
  const paper = excelPaper(design);
  const skin: ExcelSkin = design.skin || 'classic';
  const soft = tint(A, 0.82), softer = tint(A, 0.93), line = tint(A, 0.62);
  const muted = mix(K, '#ffffff', 0.42);
  const base: ExcelVisual = { color: K, size: 10.5, align: 'start' };
  const name = style || 'cell';

  if (skin === 'editorial') {
    const edMuted = mix(K, paper, 0.48), rule = mix(K, paper, 0.72), alt = mix(A, paper, 0.94), edSoft = mix(A, paper, 0.86);
    const map: Partial<Record<ExcelStyleName, ExcelVisual>> = {
      title: { ...base, size: 23, bold: true, color: K },
      subtitle: { ...base, size: 9.5, color: edMuted, italic: true },
      section: { ...base, size: 12.5, bold: true, color: K, borderTop: A },
      header: { ...base, bold: true, color: K, borderTop: K, borderBottom: A },
      cell: { ...base, borderBottom: rule },
      cellAlt: { ...base, fill: alt, borderBottom: rule },
      strong: { ...base, bold: true },
      int: { ...base, align: 'left', format: 'int', borderBottom: rule },
      intAlt: { ...base, fill: alt, align: 'left', format: 'int', borderBottom: rule },
      money: { ...base, align: 'left', format: 'money', borderBottom: rule },
      moneyAlt: { ...base, fill: alt, align: 'left', format: 'money', borderBottom: rule },
      percent: { ...base, align: 'left', format: 'percent', borderBottom: rule },
      percentAlt: { ...base, fill: alt, align: 'left', format: 'percent', borderBottom: rule },
      input: { ...base, fill: mix('#ffffff', paper, 0.35), borderBottom: K },
      inputAlt: { ...base, fill: mix('#ffffff', paper, 0.55), borderBottom: K },
      totalLabel: { ...base, fill: edSoft, bold: true, borderTop: K },
      totalNum: { ...base, fill: edSoft, bold: true, align: 'left', format: 'money', borderTop: K },
      totalInt: { ...base, fill: edSoft, bold: true, align: 'left', format: 'int', borderTop: K },
      totalPct: { ...base, fill: edSoft, bold: true, align: 'left', format: 'percent', borderTop: K },
      grandLabel: { ...base, fill: K, color: paper, bold: true, size: 11.5 },
      grandNum: { ...base, fill: K, color: paper, bold: true, size: 11.5, align: 'left', format: 'money' },
      note: { ...base, size: 9, color: edMuted, italic: true, wrap: true },
      badgeGood: { ...base, fill: alt, color: '#1f513f', bold: true, size: 9.5, align: 'center', borderBottom: '#1f513f' },
      badgeWarn: { ...base, fill: alt, color: '#8a4b12', bold: true, size: 9.5, align: 'center', borderBottom: '#b45309' },
      badgeInfo: { ...base, fill: alt, color: shade(A, 0.35), bold: true, size: 9.5, align: 'center', borderBottom: A },
      kpiLabel: { ...base, size: 9, bold: true, color: shade(A, 0.15), borderTop: A },
      kpiMoney: { ...base, size: 19, bold: true, align: 'left', format: 'money' },
      kpiInt: { ...base, size: 19, bold: true, align: 'left', format: 'int' },
      kpiPercent: { ...base, size: 19, bold: true, align: 'left', format: 'percent' },
    };
    return map[name as ExcelStyleName] || base;
  }

  if (skin === 'ledger') {
    const ledMuted = mix(K, paper, 0.45), rule = mix(K, paper, 0.78), alt = mix(paper, K, 0.05), ledSoft = mix(paper, K, 0.12), onInk = paper;
    const map: Partial<Record<ExcelStyleName, ExcelVisual>> = {
      title: { ...base, size: 20, bold: true, color: K, borderBottom: K },
      subtitle: { ...base, size: 9.5, color: ledMuted, italic: true },
      section: { ...base, fill: K, color: onInk, bold: true, size: 11 },
      header: { ...base, fill: ledSoft, color: K, bold: true, borderTop: K, borderBottom: K },
      cell: { ...base, borderBottom: rule },
      cellAlt: { ...base, fill: alt, borderBottom: rule },
      strong: { ...base, bold: true, borderBottom: rule },
      int: { ...base, align: 'left', format: 'int', borderBottom: rule },
      intAlt: { ...base, fill: alt, align: 'left', format: 'int', borderBottom: rule },
      money: { ...base, align: 'left', format: 'money', borderBottom: rule },
      moneyAlt: { ...base, fill: alt, align: 'left', format: 'money', borderBottom: rule },
      percent: { ...base, align: 'left', format: 'percent', borderBottom: rule },
      percentAlt: { ...base, fill: alt, align: 'left', format: 'percent', borderBottom: rule },
      input: { ...base, fill: mix('#ffffff', paper, 0.4), borderBottom: K },
      inputAlt: { ...base, fill: mix('#ffffff', paper, 0.6), borderBottom: K },
      totalLabel: { ...base, fill: ledSoft, bold: true, borderTop: K, borderBottom: K },
      totalNum: { ...base, fill: ledSoft, bold: true, align: 'left', format: 'money', borderTop: K, borderBottom: K },
      totalInt: { ...base, fill: ledSoft, bold: true, align: 'left', format: 'int', borderTop: K, borderBottom: K },
      totalPct: { ...base, fill: ledSoft, bold: true, align: 'left', format: 'percent', borderTop: K, borderBottom: K },
      grandLabel: { ...base, fill: K, color: onInk, bold: true, size: 11.5 },
      grandNum: { ...base, fill: K, color: onInk, bold: true, size: 11.5, align: 'left', format: 'money' },
      note: { ...base, size: 9, color: ledMuted, italic: true, wrap: true },
      badgeGood: { ...base, fill: alt, color: shade(A, 0.1), bold: true, size: 9.5, align: 'center', borderBottom: A },
      badgeWarn: { ...base, fill: alt, color: '#8a4b12', bold: true, size: 9.5, align: 'center', borderBottom: '#b45309' },
      badgeInfo: { ...base, fill: alt, color: shade(A, 0.25), bold: true, size: 9.5, align: 'center', borderBottom: A },
      kpiLabel: { ...base, fill: ledSoft, color: shade(A, 0.15), bold: true, size: 9, borderTop: A },
      kpiMoney: { ...base, fill: ledSoft, bold: true, size: 18, align: 'left', format: 'money', borderBottom: rule },
      kpiInt: { ...base, fill: ledSoft, bold: true, size: 18, align: 'left', format: 'int', borderBottom: rule },
      kpiPercent: { ...base, fill: ledSoft, bold: true, size: 18, align: 'left', format: 'percent', borderBottom: rule },
    };
    return map[name as ExcelStyleName] || base;
  }

  if (skin === 'neon') {
    const panel = mix(paper, '#ffffff', 0.055), panelAlt = mix(paper, '#ffffff', 0.1), edge = mix(paper, '#ffffff', 0.16);
    const second = validHex(design.secondary) ? design.secondary : A;
    const map: Partial<Record<ExcelStyleName, ExcelVisual>> = {
      title: { ...base, size: 21, bold: true, color: '#ffffff' },
      subtitle: { ...base, size: 9.5, color: second },
      section: { ...base, fill: A, color: onColor(A), bold: true, size: 11.5 },
      header: { ...base, fill: panelAlt, color: A, bold: true, borderBottom: A },
      cell: { ...base, color: '#e6edf3', borderBottom: edge },
      cellAlt: { ...base, fill: panel, color: '#e6edf3', borderBottom: edge },
      strong: { ...base, color: '#ffffff', bold: true },
      int: { ...base, color: '#e6edf3', align: 'left', format: 'int', borderBottom: edge },
      intAlt: { ...base, fill: panel, color: '#e6edf3', align: 'left', format: 'int', borderBottom: edge },
      money: { ...base, color: '#e6edf3', align: 'left', format: 'money', borderBottom: edge },
      moneyAlt: { ...base, fill: panel, color: '#e6edf3', align: 'left', format: 'money', borderBottom: edge },
      percent: { ...base, color: '#e6edf3', align: 'left', format: 'percent', borderBottom: edge },
      percentAlt: { ...base, fill: panel, color: '#e6edf3', align: 'left', format: 'percent', borderBottom: edge },
      input: { ...base, fill: panelAlt, color: '#ffffff', borderBottom: A },
      inputAlt: { ...base, fill: panel, color: '#ffffff', borderBottom: A },
      totalLabel: { ...base, fill: panelAlt, color: '#ffffff', bold: true, borderTop: A },
      totalNum: { ...base, fill: panelAlt, color: A, bold: true, align: 'left', format: 'money', borderTop: A },
      totalInt: { ...base, fill: panelAlt, color: A, bold: true, align: 'left', format: 'int', borderTop: A },
      totalPct: { ...base, fill: panelAlt, color: A, bold: true, align: 'left', format: 'percent', borderTop: A },
      grandLabel: { ...base, fill: A, color: onColor(A), bold: true, size: 11.5 },
      grandNum: { ...base, fill: A, color: onColor(A), bold: true, size: 11.5, align: 'left', format: 'money' },
      note: { ...base, size: 9, color: mix('#e6edf3', paper, 0.42), wrap: true },
      badgeGood: { ...base, fill: '#10261a', color: '#4ade80', bold: true, size: 9.5, align: 'center' },
      badgeWarn: { ...base, fill: '#2a2110', color: '#fbbf24', bold: true, size: 9.5, align: 'center' },
      badgeInfo: { ...base, fill: panelAlt, color: second, bold: true, size: 9.5, align: 'center' },
      kpiLabel: { ...base, fill: panel, color: tint(second, 0.25), bold: true, size: 9 },
      kpiMoney: { ...base, fill: panel, color: '#ffffff', bold: true, size: 18, align: 'left', format: 'money' },
      kpiInt: { ...base, fill: panel, color: '#ffffff', bold: true, size: 18, align: 'left', format: 'int' },
      kpiPercent: { ...base, fill: panel, color: A, bold: true, size: 18, align: 'left', format: 'percent' },
    };
    return map[name as ExcelStyleName] || base;
  }

  if (skin === 'bold') {
    const onA = onColor(A), second = validHex(design.secondary) ? design.secondary : tint(A, 0.75);
    const onSecond = onColor(second), onK = onColor(K);
    const blockAlt = mix(A, paper, 0.86);
    const map: Partial<Record<ExcelStyleName, ExcelVisual>> = {
      title: { ...base, fill: A, color: onA, size: 22, bold: true },
      subtitle: { ...base, fill: second, color: onSecond, bold: true, size: 10 },
      section: { ...base, fill: K, color: onK, bold: true, size: 12 },
      header: { ...base, fill: A, color: onA, bold: true },
      cell: { ...base },
      cellAlt: { ...base, fill: blockAlt },
      strong: { ...base, bold: true },
      int: { ...base, align: 'left', format: 'int' },
      intAlt: { ...base, fill: blockAlt, align: 'left', format: 'int' },
      money: { ...base, align: 'left', format: 'money' },
      moneyAlt: { ...base, fill: blockAlt, align: 'left', format: 'money' },
      percent: { ...base, align: 'left', format: 'percent' },
      percentAlt: { ...base, fill: blockAlt, align: 'left', format: 'percent' },
      input: { ...base, fill: mix(K, paper, 0.93), borderBottom: A },
      inputAlt: { ...base, fill: mix(K, paper, 0.88), borderBottom: A },
      totalLabel: { ...base, fill: K, color: onK, bold: true, borderTop: A },
      totalNum: { ...base, fill: K, color: onK, bold: true, align: 'left', format: 'money', borderTop: A },
      totalInt: { ...base, fill: K, color: onK, bold: true, align: 'left', format: 'int', borderTop: A },
      totalPct: { ...base, fill: K, color: onK, bold: true, align: 'left', format: 'percent', borderTop: A },
      grandLabel: { ...base, fill: A, color: onA, bold: true, size: 12 },
      grandNum: { ...base, fill: A, color: onA, bold: true, size: 12, align: 'left', format: 'money' },
      note: { ...base, size: 9, color: mix(K, paper, 0.25), wrap: true },
      badgeGood: { ...base, fill: '#16a34a', color: '#ffffff', bold: true, size: 9.5, align: 'center' },
      badgeWarn: { ...base, fill: second, color: onSecond, bold: true, size: 9.5, align: 'center' },
      badgeInfo: { ...base, fill: mix(A, paper, 0.85), color: shade(A, 0.4), bold: true, size: 9.5, align: 'center' },
      kpiLabel: { ...base, fill: K, color: onK, bold: true, size: 9 },
      kpiMoney: { ...base, fill: second, color: onSecond, bold: true, size: 20, align: 'left', format: 'money' },
      kpiInt: { ...base, fill: second, color: onSecond, bold: true, size: 20, align: 'left', format: 'int' },
      kpiPercent: { ...base, fill: second, color: onSecond, bold: true, size: 20, align: 'left', format: 'percent' },
    };
    return map[name as ExcelStyleName] || base;
  }

  switch (name) {
    case 'title': return { ...base, size: 19, bold: true };
    case 'subtitle': return { ...base, size: 9.5, color: muted };
    case 'section': return { ...base, fill: A, color: '#ffffff', bold: true, size: 11 };
    case 'header': return { ...base, fill: A, color: '#ffffff', bold: true };
    case 'cellAlt': return { ...base, fill: softer };
    case 'strong': return { ...base, bold: true };
    case 'int': return { ...base, align: 'left', format: 'int' };
    case 'intAlt': return { ...base, fill: softer, align: 'left', format: 'int' };
    case 'money': return { ...base, align: 'left', format: 'money' };
    case 'moneyAlt': return { ...base, fill: softer, align: 'left', format: 'money' };
    case 'percent': return { ...base, align: 'left', format: 'percent' };
    case 'percentAlt': return { ...base, fill: softer, align: 'left', format: 'percent' };
    case 'input': return { ...base, fill: '#ffffff', borderBottom: line };
    case 'inputAlt': return { ...base, fill: '#fafafa', borderBottom: line };
    case 'totalLabel': return { ...base, fill: soft, bold: true, borderTop: A };
    case 'totalNum': return { ...base, fill: soft, bold: true, align: 'left', format: 'money', borderTop: A };
    case 'totalInt': return { ...base, fill: soft, bold: true, align: 'left', format: 'int', borderTop: A };
    case 'totalPct': return { ...base, fill: soft, bold: true, align: 'left', format: 'percent', borderTop: A };
    case 'grandLabel': return { ...base, fill: A, color: '#ffffff', bold: true, size: 11 };
    case 'grandNum': return { ...base, fill: A, color: '#ffffff', bold: true, size: 11, align: 'left', format: 'money' };
    case 'note': return { ...base, size: 9, color: muted, italic: true, wrap: true };
    case 'badgeGood': return { ...base, fill: '#dcfce7', color: '#166534', bold: true, size: 9.5, align: 'center' };
    case 'badgeWarn': return { ...base, fill: '#fef3c7', color: '#92400e', bold: true, size: 9.5, align: 'center' };
    case 'badgeInfo': return { ...base, fill: softer, color: shade(A, 0.18), bold: true, size: 9.5, align: 'center' };
    case 'kpiLabel': return { ...base, fill: softer, color: shade(A, 0.1), bold: true, size: 9 };
    case 'kpiMoney': return { ...base, fill: softer, bold: true, size: 16, align: 'left', format: 'money' };
    case 'kpiInt': return { ...base, fill: softer, bold: true, size: 16, align: 'left', format: 'int' };
    case 'kpiPercent': return { ...base, fill: softer, bold: true, size: 16, align: 'left', format: 'percent' };
    case 'spacer': return { ...base, size: 6 };
    case 'cell':
    default: return base;
  }
}

export function displayExcelValue(value: string | number | undefined, visual: ExcelVisual): string {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'number') return String(value);
  if (!Number.isFinite(value)) return '';
  if (visual.format === 'money') return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (visual.format === 'int') return Math.round(value).toLocaleString('en-US');
  if (visual.format === 'percent') return (value * 100).toLocaleString('en-US', { maximumFractionDigits: 1 }) + '%';
  return value.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export function excelNumFmt(format: ExcelVisual['format']): string | undefined {
  if (format === 'money') return '#,##0.00';
  if (format === 'int') return '#,##0';
  if (format === 'percent') return '0%';
  return undefined;
}

export function argb(hex: string): string {
  return 'FF' + clean(hex).slice(1).toUpperCase();
}
