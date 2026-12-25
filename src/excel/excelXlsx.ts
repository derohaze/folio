import ExcelJS from 'exceljs';
import { argb, excelNumFmt, excelPaper, excelVisual, resolveExcelTheme } from './excelStyles';
import { evaluateSheet } from './formula';
import { dataUrlMime } from '../editor/imageTools';
import { isFormula, type ExcelWorkbook } from './excelTypes';
import { brand } from '../brand';

export async function buildExcelBlob(workbook: ExcelWorkbook): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  wb.creator = brand.name;
  wb.created = new Date();
  wb.modified = new Date();
  const { design, accent, font } = resolveExcelTheme(workbook);
  const fontName = font === 'serif' ? 'Simplified Arabic' : 'Segoe UI';

  for (const sheet of workbook.sheets) {
    const worksheet = wb.addWorksheet((sheet.name || 'Sheet').slice(0, 31), {
      views: sheet.freezeRows
        ? [{ state: 'frozen', ySplit: sheet.freezeRows, showGridLines: false, rightToLeft: true }]
        : [{ showGridLines: false, rightToLeft: true }],
      pageSetup: {
        paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0,
        margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
      },
    });
    worksheet.columns = sheet.columns.map(width => ({ width: Math.max(6, width) }));
    const values = evaluateSheet(sheet);
    const covered = new Set<string>();
    for (const merge of sheet.merges || []) {
      for (let r = merge.r; r < merge.r + merge.rs; r++) {
        for (let c = merge.c; c < merge.c + merge.cs; c++) {
          if (r !== merge.r || c !== merge.c) covered.add(r + ',' + c);
        }
      }
    }

    sheet.rows.forEach((row, r) => {
      const height = sheet.rowHeights?.[r];
      if (height) worksheet.getRow(r + 1).height = height;
      row.forEach((raw, c) => {
        if (!raw) return;
        if (covered.has(r + ',' + c)) return;
        const cell = worksheet.getCell(r + 1, c + 1);
        const visual = excelVisual(raw.s, design, accent);
        const evaluated = values[r]?.[c];
        if (isFormula(raw.v)) {
          cell.value = { formula: raw.v.slice(1), result: evaluated === undefined ? 0 : evaluated } as ExcelJS.CellFormulaValue;
        } else if (raw.v !== undefined) {
          cell.value = raw.v;
        }
        cell.font = {
          name: fontName, size: visual.size, bold: visual.bold, italic: visual.italic,
          color: { argb: argb(visual.color) },
        };
        if (visual.fill) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(visual.fill) } };
        }
        const border: { top?: ExcelJS.Border; bottom?: ExcelJS.Border } = {};
        if (visual.borderTop) border.top = { style: 'medium', color: { argb: argb(visual.borderTop) } };
        if (visual.borderBottom) border.bottom = { style: 'thin', color: { argb: argb(visual.borderBottom) } };
        if (border.top || border.bottom) cell.border = border;
        cell.alignment = {
          horizontal: visual.align === 'left' ? 'left' : visual.align === 'center' ? 'center' : 'right',
          vertical: 'middle', wrapText: visual.wrap || false, readingOrder: 'rtl',
        };
        const fmt = excelNumFmt(visual.format);
        if (fmt) cell.numFmt = fmt;
      });
    });

    const paper = excelPaper(design);
    if (paper.toLowerCase() !== '#ffffff') {
      const filled = new Set<string>();
      sheet.rows.forEach((row, r) => row.forEach((raw, c) => {
        if (raw && excelVisual(raw.s, design, accent).fill) filled.add(r + ',' + c);
      }));
      const maxCols = Math.max(sheet.columns.length, ...sheet.rows.map(row => row.length));
      for (let r = 0; r < sheet.rows.length; r++) {
        for (let c = 0; c < maxCols; c++) {
          if (filled.has(r + ',' + c)) continue;
          worksheet.getCell(r + 1, c + 1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(paper) } };
        }
      }
    }

    for (const merge of sheet.merges || []) {
      if (merge.rs === 1 && merge.cs === 1) continue;
      worksheet.mergeCells(merge.r + 1, merge.c + 1, merge.r + merge.rs, merge.c + merge.cs);
    }

    // Sheet images sit just below the table so they do not cover cells.
    for (const image of sheet.images || []) {
      const mime = dataUrlMime(image.src);
      const base64 = image.src.split(',')[1];
      if (!mime || mime === 'webp' || !base64) continue;
      const imageId = wb.addImage({ base64, extension: mime === 'png' ? 'png' : 'jpeg' });
      worksheet.addImage(imageId, {
        tl: { col: 0.2, row: sheet.rows.length + 1.2 },
        ext: { width: image.width, height: image.height },
      });
    }
  }

  const data = await wb.xlsx.writeBuffer();
  return new Blob([data as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
