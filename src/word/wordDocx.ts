import {
  AlignmentType, BorderStyle, Document, Footer, Header, ImageRun, LevelFormat, PageBreak, PageNumber, Packer,
  Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, VerticalAlign, WidthType,
  type IBorderOptions, type ITableCellBorders, type ITableBordersOptions, type ParagraphChild,
} from 'docx';
import { mix } from '../excel/excelStyles';
import { dataUrlBytes, dataUrlMime } from '../editor/imageTools';
import { resolveWordTheme } from './wordTemplates';
import { validHex, wordIsRtl, type WordBlock, type WordDocument } from './wordTypes';
import { brand } from '../brand';

const hx = (value: string, fallback = '1E293B') => {
  const hex = value.replace('#', '');
  return /^[0-9a-fA-F]{6}$/.test(hex) ? hex.toUpperCase() : fallback;
};

type RunOptions = { size?: number; bold?: boolean; italic?: boolean; color?: string; font?: string };

export function buildWordDocument(doc: WordDocument, meta: { title?: string } = {}) {
  const { design, accent: rawAccent, font, coverStyle, headingStyle, tableStyle, cardStyle } = resolveWordTheme(doc);
  const accent = validHex(rawAccent) ? rawAccent : design.accent;
  const accentDark = mix(accent, design.ink, 0.45);
  const tint = mix(accent, '#ffffff', 0.9);
  const tintSoft = mix(accent, '#ffffff', 0.955);
  const ink = design.ink;
  const muted = mix(ink, '#ffffff', 0.42);
  const line = mix(accent, '#ffffff', 0.78);
  const rtl = wordIsRtl(doc);
  const align = rtl ? AlignmentType.RIGHT : AlignmentType.LEFT;
  const startSide = rtl ? 'right' : 'left';
  const fontName = font === 'serif' ? 'Simplified Arabic' : 'Segoe UI';
  const accentLuma = (() => {
    const hex = hx(accent);
    return 0.299 * parseInt(hex.slice(0, 2), 16) + 0.587 * parseInt(hex.slice(2, 4), 16) + 0.114 * parseInt(hex.slice(4, 6), 16);
  })();
  const onAccent = accentLuma > 150 ? ink : '#ffffff';
  const darkCover = coverStyle === 'obsidian';
  let listInstance = 0;
  let sectionNumber = 0;

  const runs = (value: string, options: RunOptions = {}): TextRun[] => {
    const lines = (value || '').split('\n');
    return lines.map((text, index) => new TextRun({
      text: text || (lines.length === 1 ? ' ' : ''),
      break: index > 0 ? 1 : undefined,
      rightToLeft: rtl,
      font: options.font || fontName,
      size: options.size ?? 21,
      bold: options.bold,
      italics: options.italic,
      color: hx(options.color || ink),
    }));
  };
  const border = (color: string, size = 6, space = 4): IBorderOptions => ({ style: BorderStyle.SINGLE, size, color: hx(color), space });

  const textParagraph = (value: string, options: RunOptions & {
    align?: 'start' | 'center'; before?: number; after?: number; line?: number; keepNext?: boolean;
  } = {}) => new Paragraph({
    bidirectional: rtl,
    alignment: options.align === 'center' ? AlignmentType.CENTER : align,
    spacing: { before: options.before ?? 0, after: options.after ?? 120, line: options.line ?? 320 },
    keepNext: options.keepNext,
    children: runs(value, options),
  });

  function heading(block: Extract<WordBlock, { type: 'heading' }>) {
    const text = block.text;
    if (block.level === 1) {
      const base = { bidirectional: rtl, alignment: align, keepNext: true, spacing: { before: 320, after: 150, line: 300 } };
      if (headingStyle === 'band') return new Paragraph({
        ...base,
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: hx(tint) },
        border: { [startSide]: { ...border(accent, 24, 8) } },
        children: runs(text, { size: 30, bold: true, color: ink }),
      });
      if (headingStyle === 'block') return new Paragraph({
        ...base,
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: hx(accent) },
        spacing: { before: 360, after: 160, line: 300 },
        children: runs(text, { size: 30, bold: true, color: onAccent }),
      });
      if (headingStyle === 'number') {
        sectionNumber += 1;
        return new Paragraph({
          ...base,
          border: { bottom: border(accent, 8, 4) },
          spacing: { before: 380, after: 170, line: 300 },
          children: [
            new TextRun({ text: `${String(sectionNumber).padStart(2, '0')}  `, size: 22, bold: true, color: hx(accent), font: fontName }),
            ...runs(text, { size: 32, bold: true, color: ink }),
          ],
        });
      }
      if (headingStyle === 'rule') return new Paragraph({
        ...base,
        border: { bottom: border(accent, 12, 4) },
        children: runs(text, { size: 30, bold: true, color: ink }),
      });
      return new Paragraph({
        ...base, indent: { start: 140 },
        border: { [startSide]: border(accent, 24, 8) },
        children: runs(text, { size: 30, bold: true, color: ink }),
      });
    }
    if (block.level === 2) {
      const base = { bidirectional: rtl, alignment: align, keepNext: true, spacing: { before: 240, after: 100, line: 300 } };
      if (headingStyle === 'band') return new Paragraph({
        ...base,
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: hx(tint) },
        children: runs(text, { size: 25, bold: true, color: accentDark }),
      });
      if (headingStyle === 'block') return new Paragraph({
        ...base,
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: hx(tint) },
        border: { [startSide]: border(accent, 30, 8) },
        children: runs(text, { size: 25, bold: true, color: accentDark }),
      });
      if (headingStyle === 'marker') return new Paragraph({
        ...base, indent: { start: 140 },
        border: { [startSide]: border(accent, 18, 6) },
        children: runs(text, { size: 25, bold: true, color: accentDark }),
      });
      return new Paragraph({ ...base, children: runs(text, { size: 25, bold: true, color: accentDark }) });
    }
    return new Paragraph({
      bidirectional: rtl, alignment: align, keepNext: true,
      spacing: { before: 180, after: 70, line: 300 },
      children: runs(text, { size: 22, bold: true, color: mix(accentDark, ink, 0.35) }),
    });
  }

  function listBlock(block: Extract<WordBlock, { type: 'bullets' | 'numbers' }>) {
    listInstance += 1;
    const instance = listInstance;
    const ordered = block.type === 'numbers';
    return block.items.map(item => new Paragraph({
      bidirectional: rtl, alignment: align,
      numbering: { reference: ordered ? 'wd-numbers' : 'wd-bullets', level: 0, instance },
      spacing: { before: 20, after: 60, line: 310 },
      children: runs(item || ' ', { size: 21, color: ink }),
    }));
  }

  function cell(value: string, options: { bold?: boolean; color?: string; fill?: string; width: number; size?: number; align?: 'start' | 'center'; borders?: ITableCellBorders } = { width: 1000 }) {
    return new TableCell({
      width: { size: options.width, type: WidthType.DXA },
      shading: options.fill ? { type: ShadingType.CLEAR, color: 'auto', fill: hx(options.fill) } : undefined,
      borders: options.borders,
      verticalAlign: VerticalAlign.CENTER,
      margins: { top: 85, bottom: 85, left: 120, right: 120 },
      children: [new Paragraph({
        bidirectional: rtl,
        alignment: options.align === 'center' ? AlignmentType.CENTER : align,
        spacing: { before: 0, after: 0, line: 285 },
        children: runs(value || ' ', { size: options.size ?? 19, bold: options.bold, color: options.color || ink }),
      })],
    });
  }

  function tableBlock(block: Extract<WordBlock, { type: 'table' }>) {
    const columns = Math.max(block.headers.length, ...block.rows.map(row => row.length), 1);
    const widths = Array.from({ length: columns }, () => Math.floor(9360 / columns));
    const rows: TableRow[] = [];
    const headerFill = tableStyle === 'soft' ? tint : tableStyle === 'boxed' ? '#ffffff' : accent;
    const headerColor = tableStyle === 'soft' || tableStyle === 'boxed' ? accentDark : '#ffffff';
    const boxedCell = (header = false): ITableCellBorders => ({
      top: border(ink, 6, 4), bottom: header ? border(accent, 18, 4) : border(ink, 6, 4),
      left: border(ink, 6, 4), right: border(ink, 6, 4),
    });
    if (block.headers.some(item => item.trim())) {
      rows.push(new TableRow({
        tableHeader: true, cantSplit: true,
        children: Array.from({ length: columns }, (_, i) => cell(block.headers[i] || '', {
          bold: true, width: widths[i], size: 19.5,
          fill: tableStyle === 'minimal' || tableStyle === 'boxed' ? undefined : headerFill,
          color: tableStyle === 'minimal' || tableStyle === 'boxed' ? accentDark : headerColor,
          borders: tableStyle === 'boxed' ? boxedCell(true) : undefined,
        })),
      }));
    }
    block.rows.forEach((row, index) => {
      const fill = tableStyle === 'soft' ? (index % 2 ? tintSoft : '#ffffff')
        : tableStyle === 'minimal' || tableStyle === 'boxed' ? undefined : (index % 2 ? tintSoft : '#ffffff');
      rows.push(new TableRow({
        cantSplit: true,
        children: Array.from({ length: columns }, (_, i) => cell(row[i] || '', {
          width: widths[i], fill, color: ink, borders: tableStyle === 'boxed' ? boxedCell() : undefined,
        })),
      }));
    });
    const none = (): IBorderOptions => ({ style: BorderStyle.NONE, size: 0, color: 'auto' });
    const tableBorders: ITableBordersOptions = tableStyle === 'minimal'
      ? { top: none(), left: none(), right: none(), insideVertical: none(), bottom: border(accent, 10, 0), insideHorizontal: border('E2E8F0', 4, 0) }
      : tableStyle === 'boxed'
        ? { top: border(ink, 8, 0), left: border(ink, 8, 0), right: border(ink, 8, 0), bottom: border(ink, 8, 0), insideHorizontal: none(), insideVertical: none() }
        : { top: none(), left: none(), right: none(), bottom: none(), insideHorizontal: border(line, 4, 0), insideVertical: border(line, 4, 0) };
    return new Table({
      rows, width: { size: 100, type: WidthType.PERCENTAGE }, columnWidths: widths,
      visuallyRightToLeft: rtl, borders: tableBorders,
    });
  }

  function cardsBlock(block: Extract<WordBlock, { type: 'cards' }>) {
    const items = block.items.length ? block.items : [{ label: '', value: '' }];
    const perRow = items.length <= 4 ? items.length : 3;
    const rows: TableRow[] = [];
    for (let start = 0; start < items.length; start += perRow) {
      const chunk = items.slice(start, start + perRow);
      const width = Math.floor(9360 / Math.max(chunk.length, 1));
      const cardFill = cardStyle === 'solid' ? accent : cardStyle === 'dark' ? '#16181D' : cardStyle === 'outline' ? '#ffffff' : tint;
      const cardLabel = cardStyle === 'solid' ? mix(accent, '#ffffff', 0.72) : cardStyle === 'dark' ? accent : accentDark;
      const cardValue = cardStyle === 'solid' || cardStyle === 'dark' ? '#ffffff' : ink;
      const cardBorders: ITableCellBorders | undefined = cardStyle === 'outline'
        ? { top: border(accent, 24, 8), bottom: border(mix(accent, '#ffffff', 0.75), 6, 8), left: border(mix(accent, '#ffffff', 0.75), 6, 8), right: border(mix(accent, '#ffffff', 0.75), 6, 8) }
        : cardStyle === 'dark' ? { top: border(mix(accent, '#16181D', 0.6), 8, 8), bottom: border(mix(accent, '#16181D', 0.6), 8, 8), left: border(mix(accent, '#16181D', 0.6), 8, 8), right: border(mix(accent, '#16181D', 0.6), 8, 8) } : undefined;
      const cells = chunk.map(item => new TableCell({
        width: { size: width, type: WidthType.DXA },
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: hx(cardFill) },
        borders: cardBorders,
        verticalAlign: VerticalAlign.CENTER,
        margins: { top: 130, bottom: 130, left: 150, right: 150 },
        children: [
          new Paragraph({ bidirectional: rtl, alignment: align, spacing: { before: 0, after: 40, line: 250 }, children: runs(item.label || ' ', { size: 17, bold: true, color: cardLabel }) }),
          new Paragraph({ bidirectional: rtl, alignment: align, spacing: { before: 0, after: 0, line: 280 }, children: runs(item.value || ' ', { size: 23, bold: true, color: cardValue }) }),
        ],
      }));
      while (chunk.length < perRow) {
        cells.push(new TableCell({ width: { size: width, type: WidthType.DXA }, borders: { top: { style: BorderStyle.NONE, size: 0, color: 'auto' }, bottom: { style: BorderStyle.NONE, size: 0, color: 'auto' }, left: { style: BorderStyle.NONE, size: 0, color: 'auto' }, right: { style: BorderStyle.NONE, size: 0, color: 'auto' } }, children: [new Paragraph('')] }));
      }
      rows.push(new TableRow({ cantSplit: true, children: cells }));
    }
    const none = (): IBorderOptions => ({ style: BorderStyle.NONE, size: 0, color: 'auto' });
    const spacing = 60;
    return new Table({
      rows, width: { size: 100, type: WidthType.PERCENTAGE }, visuallyRightToLeft: rtl,
      columnWidths: Array.from({ length: perRow }, () => Math.floor(9360 / perRow)),
      borders: cardStyle === 'outline' || cardStyle === 'dark'
        ? { top: none(), bottom: none(), left: none(), right: none(), insideHorizontal: none(), insideVertical: { style: BorderStyle.SINGLE, size: 18, color: cardStyle === 'outline' ? 'FFFFFF' : '16181D' } }
        : { top: none(), bottom: none(), left: none(), right: none(), insideHorizontal: none(), insideVertical: { style: BorderStyle.SINGLE, size: 18, color: 'FFFFFF' } },
      margins: { top: spacing, bottom: spacing, left: 0, right: 0 },
    });
  }

  const callout = (block: Extract<WordBlock, { type: 'callout' }>) => new Paragraph({
    bidirectional: rtl, alignment: align,
    shading: { type: ShadingType.CLEAR, color: 'auto', fill: hx(tint) },
    border: { [startSide]: border(accent, 24, 10) },
    indent: { start: 160, end: 160 },
    spacing: { before: 160, after: 200, line: 300 },
    children: [
      ...(block.title ? [...runs(block.title, { size: 20, bold: true, color: accentDark }), new TextRun({ break: 1, text: '', size: 6 })] : []),
      ...runs(block.text || ' ', { size: 20, color: ink }),
    ],
  });

  function signatureBlock(block: Extract<WordBlock, { type: 'signature' }>) {
    const items = block.items.length ? block.items : [{ name: '', role: '' }];
    const perRow = Math.min(items.length, 3);
    const rows: TableRow[] = [];
    const grey = mix(ink, '#ffffff', 0.55);
    for (let start = 0; start < items.length; start += perRow) {
      const chunk = items.slice(start, start + perRow);
      const width = Math.floor(9360 / Math.max(chunk.length, 1));
      rows.push(new TableRow({
        cantSplit: true,
        children: chunk.map(item => new TableCell({
          width: { size: width, type: WidthType.DXA },
          margins: { top: 60, bottom: 120, left: 60, right: 60 },
          children: [
            new Paragraph({ spacing: { before: 560, after: 60 }, border: { top: border(grey, 6, 0) }, children: [new TextRun({ text: ' ', size: 4 })] }),
            new Paragraph({ bidirectional: rtl, alignment: align, spacing: { before: 0, after: 30 }, children: runs(item.name || ' ', { size: 20, bold: true, color: ink }) }),
            new Paragraph({ bidirectional: rtl, alignment: align, spacing: { before: 0, after: 0 }, children: runs(item.role || ' ', { size: 17, color: muted }) }),
          ],
        })),
      }));
    }
    const none = (): IBorderOptions => ({ style: BorderStyle.NONE, size: 0, color: 'auto' });
    return new Table({
      rows, width: { size: 100, type: WidthType.PERCENTAGE }, visuallyRightToLeft: rtl,
      columnWidths: Array.from({ length: perRow }, () => Math.floor(9360 / perRow)),
      borders: { top: none(), bottom: none(), left: none(), right: none(), insideHorizontal: none(), insideVertical: none() },
    });
  }

  function imageBlock(block: Extract<WordBlock, { type: 'image' }>): (Paragraph | Table)[] {
    const bytes = dataUrlBytes(block.src);
    const mime = dataUrlMime(block.src);
    if (!bytes || !mime || mime === 'webp') return [];
    const type = mime === 'png' ? 'png' : 'jpg';
    const naturalWidth = Math.max(1, block.pixelWidth || 600);
    const naturalHeight = Math.max(1, block.pixelHeight || Math.round(naturalWidth * 0.66));
    const share = Math.max(0.1, Math.min(1, (block.width ?? 100) / 100));
    const width = Math.max(40, Math.min(600, Math.round(600 * share)));
    const height = Math.max(20, Math.round(width * naturalHeight / naturalWidth));
    const nodes: (Paragraph | Table)[] = [new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 160, after: block.caption ? 60 : 200 },
      children: [new ImageRun({ data: Uint8Array.from(bytes), type, transformation: { width, height } })],
    })];
    if (block.caption) nodes.push(textParagraph(block.caption, { align: 'center', size: 18, color: muted, italic: true, after: 200 }));
    return nodes;
  }

  function blockNodes(block: WordBlock): (Paragraph | Table)[] {
    switch (block.type) {
      case 'title':
        return [new Paragraph({
          bidirectional: rtl, alignment: align, keepNext: true,
          spacing: { before: 60, after: 220, line: 320 },
          border: { bottom: border(accent, 18, 8) },
          children: runs(block.text || ' ', { size: 50, bold: true, color: ink }),
        })];
      case 'heading': return [heading(block)];
      case 'text': return [textParagraph(block.text || ' ', { size: 21, color: ink })];
      case 'bullets':
      case 'numbers': return listBlock(block);
      case 'table': return [tableBlock(block)];
      case 'cards': return [cardsBlock(block), textParagraph(' ', { after: 40, line: 240 })];
      case 'callout': return [callout(block)];
      case 'signature': return [signatureBlock(block)];
      case 'image': return imageBlock(block);
      case 'page-break': return [new Paragraph({ children: [new PageBreak()] })];
    }
  }

  const children: (Paragraph | Table)[] = [];
  if (doc.showCover) {
    const coverTitle = doc.cover.title || meta.title || ' ';
    const styledCover = coverStyle === 'editorial' || coverStyle === 'poster' || coverStyle === 'swiss' || coverStyle === 'obsidian';
    const shade = (fill: string) => ({ type: ShadingType.CLEAR, color: 'auto', fill: hx(fill) });
    if (coverStyle === 'editorial') {
      children.push(new Paragraph({ bidirectional: rtl, alignment: align, spacing: { before: 0, after: 820 }, shading: shade(accent), children: runs(doc.cover.author || doc.header || ' ', { size: 21, bold: true, color: onAccent }) }));
      children.push(new Paragraph({ bidirectional: rtl, alignment: align, keepNext: true, spacing: { before: 0, after: 260, line: 290 }, border: { bottom: border(accent, 12, 16) }, children: runs(coverTitle, { size: 72, bold: true, color: ink }) }));
      if (doc.cover.subtitle) children.push(new Paragraph({ bidirectional: rtl, alignment: align, spacing: { before: 0, after: 560, line: 320 }, children: runs(doc.cover.subtitle, { size: 26, italic: true, color: muted }) }));
      if (doc.cover.date) children.push(new Paragraph({ bidirectional: rtl, alignment: align, spacing: { before: 0, after: 0 }, children: [new TextRun({ text: ` ${doc.cover.date} `, size: 20, bold: true, color: '#ffffff', font: fontName, shading: shade(accent) })] }));
    } else if (coverStyle === 'poster') {
      children.push(new Paragraph({ spacing: { before: 260, after: 0 }, children: [] }));
      if (doc.cover.author) children.push(new Paragraph({ bidirectional: rtl, alignment: align, spacing: { before: 0, after: 260 }, children: [new TextRun({ text: `  ${doc.cover.author}  `, size: 21, bold: true, color: hx(design.secondary), font: fontName, shading: shade(ink) })] }));
      children.push(new Paragraph({ bidirectional: rtl, alignment: align, keepNext: true, spacing: { before: 0, after: 200, line: 270 }, border: { bottom: border(design.secondary, 24, 14) }, children: runs(coverTitle, { size: 86, bold: true, color: ink }) }));
      if (doc.cover.subtitle) children.push(new Paragraph({ bidirectional: rtl, alignment: align, spacing: { before: 0, after: 680, line: 320 }, children: runs(doc.cover.subtitle, { size: 27, bold: true, color: ink }) }));
      if (doc.cover.date) children.push(new Paragraph({ bidirectional: rtl, alignment: align, spacing: { before: 0, after: 0 }, shading: shade(accent), children: [new TextRun({ text: `  ${doc.cover.date}  `, size: 21, bold: true, color: onAccent, font: fontName })] }));
    } else if (coverStyle === 'swiss') {
      children.push(new Paragraph({ spacing: { before: 1800, after: 0 }, children: [] }));
      children.push(new Paragraph({ bidirectional: rtl, alignment: align, spacing: { before: 0, after: 200 }, children: [new TextRun({ text: '■', size: 40, color: hx(accent), font: fontName })] }));
      if (doc.cover.author) children.push(new Paragraph({ bidirectional: rtl, alignment: align, spacing: { before: 0, after: 80 }, children: runs(doc.cover.author, { size: 21, bold: true, color: ink }) }));
      children.push(new Paragraph({ bidirectional: rtl, alignment: align, keepNext: true, spacing: { before: 0, after: 180, line: 270 }, children: runs(coverTitle, { size: 70, bold: true, color: ink }) }));
      if (doc.cover.subtitle) children.push(new Paragraph({ bidirectional: rtl, alignment: align, spacing: { before: 0, after: 520, line: 320 }, border: { bottom: border(ink, 12, 18) }, children: runs(doc.cover.subtitle, { size: 25, color: muted }) }));
      if (doc.cover.date) children.push(new Paragraph({ bidirectional: rtl, alignment: align, spacing: { before: 0, after: 0 }, children: runs(doc.cover.date, { size: 21, bold: true, color: accent }) }));
    } else if (darkCover) {
      const darkFill = shade('#0F1115');
      children.push(new Paragraph({ spacing: { before: 1400, after: 0 }, shading: darkFill, children: [new TextRun({ text: ' ', size: 20, color: '#0F1115' })] }));
      if (doc.cover.author) children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 280 }, shading: darkFill, children: runs(doc.cover.author, { size: 22, bold: true, color: accent }) }));
      children.push(new Paragraph({ bidirectional: rtl, alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 0, after: 240, line: 300 }, shading: darkFill, children: runs(coverTitle, { size: 72, bold: true, color: '#ffffff' }) }));
      if (doc.cover.subtitle) children.push(new Paragraph({ bidirectional: rtl, alignment: AlignmentType.CENTER, spacing: { before: 0, after: 520, line: 320 }, shading: darkFill, children: runs(doc.cover.subtitle, { size: 25, color: '#CBD5E1' }) }));
      if (doc.cover.date) children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 120 }, shading: darkFill, children: runs(doc.cover.date, { size: 21, bold: true, color: design.secondary }) }));
      children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 0 }, shading: darkFill, border: { bottom: border(accent, 24, 20) }, children: [new TextRun({ text: ' ', size: 8, color: '#0F1115' })] }));
    } else {
      children.push(textParagraph(' ', { after: 0, line: 240, size: 20 }));
      children.push(new Paragraph({ spacing: { before: 2600, after: 0 }, children: [] }));
      if (doc.cover.author) children.push(textParagraph(doc.cover.author, { align: 'center', after: 260, size: 22, bold: true, color: accent }));
      children.push(textParagraph(coverTitle, { align: 'center', after: 240, size: 64, bold: true, color: ink, line: 320 }));
      children.push(new Paragraph({
        alignment: AlignmentType.CENTER, spacing: { before: 0, after: 280 },
        border: { bottom: border(accent, 12, 0) },
        children: [new TextRun({ text: ' ', size: 4 })],
      }));
      if (doc.cover.subtitle) children.push(textParagraph(doc.cover.subtitle, { align: 'center', after: 720, size: 24, color: muted, line: 320 }));
      if (doc.cover.date) children.push(textParagraph(doc.cover.date, { align: 'center', after: 0, size: 20, bold: true, color: accent }));
    }
    children.push(new Paragraph({ children: [new PageBreak()] }));
  }
  for (const block of doc.blocks) {
    if (block.type === 'page-break' && children.length && children[children.length - 1] instanceof Paragraph) {
      // Keep manual page breaks as their own paragraph.
    }
    children.push(...blockNodes(block));
  }
  if (!children.some(item => item instanceof Table) && !doc.blocks.length) {
    children.push(textParagraph(' ', { size: 21 }));
  }
  if (!children.length) children.push(textParagraph(' ', { size: 21 }));

  const emptyHeader = new Header({ children: [new Paragraph('')] });
  const emptyFooter = new Footer({ children: [new Paragraph('')] });
  const header = new Header({
    children: [new Paragraph({
      bidirectional: rtl, alignment: align,
      border: { bottom: border(line, 4, 2) },
      spacing: { before: 0, after: 40 },
      children: runs(doc.header || ' ', { size: 16, color: muted }),
    })],
  });
  const footerChildren: ParagraphChild[] = [
    ...(doc.footer ? [...runs(doc.footer, { size: 16, color: muted }), new TextRun({ text: '   ·   ', size: 16, color: muted, rightToLeft: rtl }) ] : []),
    new TextRun({ children: [PageNumber.CURRENT], size: 16, bold: true, color: hx(accent), font: fontName }),
  ];
  const footer = new Footer({
    children: [new Paragraph({
      alignment: AlignmentType.CENTER, spacing: { before: 40, after: 0 },
      border: { top: border(line, 4, 4) },
      children: footerChildren,
    })],
  });

  return new Document({
    creator: doc.cover.author || meta.title || brand.name,
    title: meta.title || doc.cover.title || 'Document',
    description: doc.cover.subtitle || '',
    styles: {
      default: {
        document: {
          run: { font: fontName, size: 21, color: hx(ink), rightToLeft: rtl },
          paragraph: { spacing: { after: 120, line: 320 } },
        },
      },
    },
    numbering: {
      config: [
        {
          reference: 'wd-bullets',
          levels: [{
            level: 0, format: LevelFormat.BULLET, text: '•', alignment: rtl ? AlignmentType.RIGHT : AlignmentType.LEFT,
            style: { run: { color: hx(accent), font: fontName }, paragraph: { indent: { start: 420, hanging: 260 } } },
          }],
        },
        {
          reference: 'wd-numbers',
          levels: [{
            level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: rtl ? AlignmentType.RIGHT : AlignmentType.LEFT,
            style: { run: { color: hx(accent), bold: true, font: fontName }, paragraph: { indent: { start: 420, hanging: 280 } } },
          }],
        },
      ],
    },
    sections: [{
      properties: {
        titlePage: doc.showCover,
        page: { margin: { top: 1380, bottom: 1280, left: 1260, right: 1260, header: 620, footer: 620 } },
      },
      headers: doc.showCover
        ? { default: doc.header ? header : emptyHeader, first: emptyHeader }
        : { default: doc.header ? header : emptyHeader },
      footers: doc.showCover
        ? { default: footer, first: emptyFooter }
        : { default: footer },
      children,
    }],
  });
}

export async function buildWordBlob(doc: WordDocument, title?: string): Promise<Blob> {
  return Packer.toBlob(buildWordDocument(doc, { title }));
}
