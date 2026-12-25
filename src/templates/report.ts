import reportText from './mhd-report.txt?raw';
import type { WordDocument } from '../word/wordTypes';
import { wordText } from '../word/wordTypes';
import type { ExcelWorkbook } from '../excel/excelTypes';
import { templateDesign, type TemplateId, type ModernDesign } from './templateCatalog';
import { iconArtwork, pageArtwork, sectionIcon, typstSvg } from './pdfArtwork';
import { readPdfStyle, type PdfBlockStyle } from '../editor/pdfBlockStyle';
import { dataUrlBytes, dataUrlMime } from '../editor/imageTools';

export type { TemplateId } from './templateCatalog';
export type Cover = { title: string; brand: string; website: string; subtitle: string; date?: string; logo?: string | null; accent?: string; font?: 'sans' | 'serif' };
export type DocumentKind = 'pdf' | 'word' | 'excel';
export type DocumentProject = { id: string; title: string; content: string; updatedAt: number; kind?: DocumentKind; template?: TemplateId; cover?: Cover; showCover?: boolean; word?: WordDocument; excel?: ExcelWorkbook; folderId?: string | null; workspaceId?: string; favorite?: boolean; trashedAt?: number; tags?: string[] };
export const projectKind = (project: DocumentProject): DocumentKind => project.kind || 'pdf';
export function projectSearchText(project: DocumentProject) {
  if (project.kind === 'word' && project.word) return project.title + '\n' + wordText(project.word);
  if (project.kind === 'excel' && project.excel) return project.title + '\n' + project.excel.sheets.map(sheet =>
    sheet.name + '\n' + sheet.rows.map(row => row.map(cell => cell?.v ?? '').join(' ')).join('\n')).join('\n');
  return project.title + '\n' + project.content.replace(/<[^>]*>/g, ' ');
}
export function projectBytes(project: DocumentProject) {
  const payload = project.kind === 'word' ? (project.word || '') : project.kind === 'excel' ? (project.excel || '') : project.content;
  return new TextEncoder().encode(JSON.stringify(payload)).length;
}
export const defaultCover: Cover = {
  title: 'تقرير الأداء الشهري',
  brand: 'شركة الأفق للتقنية',
  website: 'example.com',
  subtitle: 'ملخص أداء المنصة الرقمية ومؤشرات الزيارات',
};
export const logoUrl = (cover: Cover) => cover.logo || null;
export const escapeHtml = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
function inline(s: string) {
  return escapeHtml(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}
// Match the section order and cutoff used by the original ReportLab report.
function reportHtml(raw: string) {
  let lines = raw.replace(/^\uFEFF/, '').split(/\r?\n/);
  const cutoff = lines.findIndex(l => /^#\s*\*{0,3}15\b/.test(l.trim()));
  if (cutoff >= 0) lines = lines.slice(0, cutoff);
  const preamble: string[] = [], sections = new Map<number, string[]>();
  let current = preamble;
  for (const line of lines) {
    const match = line.trim().match(/^#\s+(\d+)\s+[—–-]\s*(.*)$/);
    if (match) { current = []; sections.set(Number(match[1]), current); }
    current.push(line);
  }
  lines = [...preamble, ...[5,8,1,2,3,4,11,12,13,14,6,7,9,10].flatMap(n => sections.get(n) || [])];
  const out: string[] = [];
  let paragraph: string[] = [], list = false;
  function flush() {
    if (paragraph.length) { out.push('<p>' + inline(paragraph.join(' ')) + '</p>'); paragraph = []; }
    if (list) { out.push('</ul>'); list = false; }
  }
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || /^(?:-{3,}|_{3,}|\*{3,})$/.test(line)) { flush(); continue; }
    const heading = line.match(/^(#{1,3})\s*(.*)$/);
    const bullet = line.match(/^[-*•]\s+(.*)$/);
    if (heading) {
      flush(); const level = heading[1].length;
      out.push('<h' + level + '>' + inline(heading[2]) + '</h' + level + '>');
    } else if (bullet) {
      if (paragraph.length) flush();
      if (!list) { out.push('<ul>'); list = true; }
      out.push('<li><p>' + inline(bullet[1].replace(/\.$/, '')) + '</p></li>');
    } else {
      if (list) flush();
      paragraph.push(line);
    }
  }
  flush();
  return out.join('') || '<p></p>';
}
export const defaultReport: DocumentProject = {
  id: 'mhd-default', title: 'تقرير الأداء والتطوير الرقمي', content: reportHtml(reportText),
  updatedAt: 0, template: 'mhd', cover: {
    title: 'تقرير الأداء والتطوير الرقمي', brand: 'My Home Development', website: 'myhomedevelopment.com',
    subtitle: 'تقرير أداء الموقع وإحصائيات الزوار والأعمال التقنية',
  },
};
export const coverDate = (cover?: Cover) => {
  if (cover?.date !== undefined) return cover.date;
  const d = new Date();
  const months = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  return 'تاريخ التقرير: ' + d.getDate() + ' ' + months[d.getMonth()] + ' ' + d.getFullYear();
};
const q = (s: string) => JSON.stringify(s);
function textStyle(base: string, style: PdfBlockStyle) {
  let result = base;
  if (style.size) result = result.replace(/size: [\d.]+pt/, 'size: ' + style.size + 'pt');
  if (style.color) {
    const fill = 'fill: rgb(' + q(style.color) + ')';
    result = /fill: rgb\("#[\da-f]+"\)/i.test(result) ? result.replace(/fill: rgb\("#[\da-f]+"\)/i, fill) : result + ', ' + fill;
  }
  return result;
}
function styledBlock(el: Element, source: string) {
  const style = readPdfStyle(el);
  const options: string[] = [];
  if (style.background && el.tagName.toLowerCase() !== 'table') {
    options.push('fill: rgb(' + q(style.background) + ')', 'inset: 6pt', 'radius: 3pt');
  }
  if (style.spacing !== undefined) options.push('below: ' + style.spacing + 'pt');
  const settings = [
    style.align && (style.align === 'justify' ? '#set par(justify: true)' : '#set align(' + style.align + ')'),
    style.color && '#set text(fill: rgb(' + q(style.color) + '))',
    style.size && '#set text(size: ' + style.size + 'pt)',
  ].filter(Boolean).join('\n');
  if (!options.length && !settings) return source;
  return '#block(width: 100%' + (options.length ? ', ' + options.join(', ') : '') + ')[\n' + settings + '\n' + source + '\n]';
}
function ruleSource(el: Element) {
  return el.getAttribute('data-pdf-break') === 'true' ? '#pagebreak(weak: true)' :
    '#block(above: 6pt, below: 6pt)[#line(length: 100%, stroke: 0.5pt + gray)]';
}
// Images are stored as data URLs in the document HTML. The renderer writes each
// unique image once as a separate file next to the Typst source, so the source
// stays small and repeated images are not sent twice.
export type TypstAsset = { name: string; bytes: number[] };
let imageRegistry: { map: Map<string, string>; assets: TypstAsset[] } | null = null;
function imageFileName(src: string) {
  if (!imageRegistry) return null;
  const existing = imageRegistry.map.get(src);
  if (existing) return existing;
  const mime = dataUrlMime(src);
  const bytes = dataUrlBytes(src);
  if (!mime || mime === 'webp' || !bytes) return null;
  const name = 'folio-image-' + (imageRegistry.map.size + 1) + (mime === 'png' ? '.png' : '.jpg');
  imageRegistry.map.set(src, name);
  imageRegistry.assets.push({ name, bytes });
  return name;
}
function pdfImageSource(el: Element) {
  const name = imageFileName(el.getAttribute('src') || '');
  if (!name) return '';
  const raw = Number(el.getAttribute('data-pdf-width'));
  const width = Number.isFinite(raw) && raw > 0 ? Math.max(5, Math.min(100, raw)) : 100;
  const align = el.getAttribute('data-pdf-align');
  const alignment = align === 'left' || align === 'right' ? align : 'center';
  return '#block(above: 5pt, below: 8pt, width: 100%)[#align(' + alignment + ')[#image("' + name +
    '", width: ' + width + '%, fit: "contain")]]';
}
function inlineImageSource(el: Element) {
  const name = imageFileName(el.getAttribute('src') || '');
  return name ? '#image("' + name + '", width: 100%)' : '';
}
function marked(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return '#text(' + q(node.textContent || '') + ')';
  if (!(node instanceof Element)) return '';
  const tag = node.tagName.toLowerCase();
  const content = Array.from(node.childNodes).map(marked).join('');
  if (tag === 'strong' || tag === 'b') return '#strong[' + content + ']';
  if (tag === 'em' || tag === 'i') return '#emph[' + content + ']';
  if (tag === 's' || tag === 'del') return '#strike[' + content + ']';
  if (tag === 'br') return '#linebreak()';
  if (tag === 'img') return inlineImageSource(node);
  return content;
}
function table(el: Element, rtl: boolean, accent: string, stripe = '#F2F1F5', treatment: 'solid'|'soft'|'minimal' = 'solid') {
  const custom = readPdfStyle(el);
  const rows = Array.from(el.querySelectorAll('tr')).map(row => Array.from(row.children));
  const occupied: number[] = [], widths: number[] = [], cells: string[] = [];
  let columns = 0;
  rows.forEach((row, index) => {
    let column = 0;
    for (const cell of row) {
      while ((occupied[column] || 0) > index) column++;
      const colspan = Math.max(1, Math.min(24, parseInt(cell.getAttribute('colspan') || '1', 10) || 1));
      const rowspan = Math.max(1, Math.min(100, parseInt(cell.getAttribute('rowspan') || '1', 10) || 1));
      const colwidth = (cell.getAttribute('colwidth') || '').split(',').map(Number);
      for (let i = 0; i < colspan; i++) {
        occupied[column+i] = index + rowspan;
        if (colwidth[i] > 0) widths[column+i] = colwidth[i];
      }
      column += colspan; columns = Math.max(columns, column);
      const header = cell.tagName.toLowerCase() === 'th';
      const fill = header ? 'rgb("' + (custom.background || (treatment === 'solid' ? accent : stripe)) + '")'
        : treatment === 'minimal' || index % 2 ? 'white' : 'rgb("' + stripe + '")';
      const span = (colspan > 1 ? ', colspan: ' + colspan : '') + (rowspan > 1 ? ', rowspan: ' + rowspan : '');
      const content = Array.from(cell.childNodes).map(marked).join('');
      cells.push('table.cell(fill: ' + fill + span + ')[' + (header ? '#text(fill: ' +
        (custom.color ? 'rgb(' + q(custom.color) + ')' : custom.background ? 'black' : treatment === 'solid' ? 'white' : 'rgb(' + q(accent) + ')') + ', weight: "bold")[' : '') +
        content + (header ? ']' : '') + ']');
    }
  });
  if (!columns || columns > 100) return '';
  const knownWidths = widths.filter(w => w > 0);
  const defaultWidth = knownWidths.length ? Math.round(knownWidths.reduce((a,b) => a+b, 0) / knownWidths.length) : 1;
  const proportions = '(' + Array.from({length:columns}, (_, i) => (widths[i] || defaultWidth) + 'fr').join(', ') + ',)';
  const alignment = custom.align && custom.align !== 'justify' ? custom.align : rtl ? 'right' : 'left';
  return '#table(columns: ' + proportions + ', align: ' + alignment + ' + horizon, inset: (x: 8pt, y: 7pt), ' +
    'stroke: ' + (treatment === 'minimal' ? '(bottom: 0.5pt + rgb("' + accent + '"))' : '0.4pt + rgb("#C9D6D7")') + ', ' +
    cells.join(', ') + ')';
}
function tint(hex: string) {
  return '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * .09 + 255 * .91)
    .toString(16).padStart(2, '0')).join('');
}
// Layouts with their own cover architecture and body typography.
function featureSource(p: DocumentProject, design: ModernDesign): string {
  const doc = new DOMParser().parseFromString(p.content, 'text/html');
  const rtl = /[\u0600-\u06ff]/.test(doc.body.textContent || p.title);
  const cover = p.cover || {title: p.title, brand: '', website: '', subtitle: ''} as Cover;
  const accent = cover.accent && /^#[0-9a-f]{6}$/i.test(cover.accent) ? cover.accent : design.accent;
  const font = cover.font || design.font;
  const align = rtl ? 'right' : 'left';
  const lines: string[] = [];
  let seenChapter = false;
  let sectionNo = 0;
  for (const el of Array.from(doc.body.children)) {
    const tag = el.tagName.toLowerCase();
    const custom = readPdfStyle(el);
    if (tag === 'hr') { lines.push(ruleSource(el)); continue; }
    if (tag === 'img') { const source = pdfImageSource(el); if (source) lines.push(source); continue; }
    if (tag === 'table') {
      const treatment = design.id === 'editorial' ? 'minimal' : design.id === 'swiss' ? 'soft' : 'solid';
      lines.push(styledBlock(el, table(el, rtl, accent, tint(accent), treatment)));
      continue;
    }
    if (tag === 'ul' || tag === 'ol') {
      const items: string[] = [];
      Array.from(el.children).forEach((li, i) => {
        const prefix = tag === 'ol' ? (i + 1) + '. ' : design.id === 'swiss' ? '— ' : '• ';
        items.push('#block(inset: (x: 6mm), above: 2pt, below: 3pt)[#text(fill: rgb(' + q(design.id === 'editorial' ? accent : accent) + '))[' +
          '#text(' + q(prefix) + ')]' + marked(li) + ']');
      });
      lines.push(styledBlock(el, items.join('\n')));
      continue;
    }
    if (!el.textContent?.trim()) continue;
    const level = /^h[1-3]$/.test(tag) ? Number(tag[1]) : 0;
    if (level === 1) {
      if (seenChapter) lines.push('#pagebreak(weak: true)');
      seenChapter = true;
    }
    if (design.id === 'poster' && (level === 1 || level === 2)) {
      const box = level === 1 ? accent : design.secondary;
      const fg = level === 1 ? '#ffffff' : design.ink;
      lines.push(styledBlock(el, '#block(above: 15pt, below: 9pt, width: 100%, fill: rgb(' + q(box) + '), inset: (x: 8pt, y: 6pt), radius: 2pt)[#text(size: ' +
        (level === 1 ? '18' : '12.5') + 'pt, weight: "bold", fill: rgb(' + q(fg) + '))[' + marked(el) + ']]'));
    } else if (design.id === 'swiss' && (level === 1 || level === 2)) {
      if (level === 1) {
        sectionNo += 1;
        lines.push(styledBlock(el, '#block(above: 16pt, below: 9pt, width: 100%, stroke: (bottom: 1pt + rgb(' + q(design.ink) + ')), inset: (bottom: 6pt))[#text(size: 17pt, weight: "bold", fill: rgb(' + q(design.ink) + '))[#text(size: 11pt, fill: rgb(' + q(accent) + '))[' + q(String(sectionNo).padStart(2, '0')) + ']#h(4mm)' + marked(el) + ']]'));
      } else {
        lines.push(styledBlock(el, '#block(above: 11pt, below: 6pt)[#text(size: 12pt, weight: "bold", fill: rgb(' + q(design.ink) + '))[' + marked(el) + ']]'));
      }
    } else if (design.id === 'editorial' && (level === 1 || level === 2)) {
      if (level === 1) {
        lines.push(styledBlock(el, '#block(above: 16pt, below: 10pt, width: 100%)[#text(size: 25pt, weight: "bold", fill: rgb(' + q(design.ink) + '))[' + marked(el) + ']#v(2mm)#line(length: 24mm, stroke: 1.8pt + rgb(' + q(accent) + '))]'));
      } else {
        lines.push(styledBlock(el, '#block(above: 11pt, below: 6pt)[#text(size: 13.5pt, weight: "bold", fill: rgb(' + q(accent) + '))[' + marked(el) + ']]'));
      }
    } else if (level) {
      const hStyle = level === 3 ? 'size: 10.5pt, weight: "bold", fill: rgb(' + q(design.id === 'editorial' ? accent : design.ink) + ')'
        : 'size: 10.5pt, weight: "bold", fill: rgb(' + q(accent) + ')';
      lines.push(styledBlock(el, '#block(above: 9pt, below: 6pt)[#text(' + textStyle(hStyle, custom) + ')[' + marked(el) + ']]'));
    } else {
      const bodySize = design.id === 'poster' ? '11.5' : design.id === 'editorial' ? '10.8' : '10.5';
      lines.push(styledBlock(el, '#block(above: 4pt, below: 7pt)[#text(' + textStyle('size: ' + bodySize + 'pt, fill: rgb(' + q(design.ink) + ')', custom) + ')[' + marked(el) + ']]'));
    }
  }
  const background = (front: boolean) => 'image(bytes(' + q(pageArtwork(design, front, accent)) +
    '), width: 210mm, height: 297mm, fit: "contain")';
  const margin = design.id === 'editorial' ? '(x: 20mm, top: 26mm, bottom: 20mm)'
    : design.id === 'poster' ? '(x: 18mm, top: 22mm, bottom: 20mm)' : '(x: 16mm, top: 24mm, bottom: 18mm)';
  const edge = design.id === 'editorial' ? '20mm' : design.id === 'poster' ? '18mm' : '16mm';
  const footer = design.id === 'poster'
    ? 'place(bottom + right, dx: -' + edge + ', dy: -9mm, box(fill: rgb(' + q(accent) + '), inset: (x: 5pt, y: 2pt), radius: 3pt)[#text(size: 8pt, weight: "bold", fill: white)[#counter(page).display()]])'
    : design.id === 'swiss'
      ? 'place(bottom + right, dx: -' + edge + ', dy: -7mm, text(size: 8pt, weight: "bold", fill: rgb(' + q(design.ink) + '))[#counter(page).display()])'
      : 'place(bottom + center, dy: -9mm, text(size: 8pt, fill: rgb(' + q(design.ink) + '))[#counter(page).display()])';
  const page = '#set page(paper: "a4", margin: ' + margin + ', background: context {' +
    'if counter(page).get().first() == 1 { place(top + left, ' + background(true) + ') } else { place(top + left, ' +
    background(false) + ') } }, foreground: context { if counter(page).get().first() > 1 {' +
    'place(top + right, dx: -' + edge + ', dy: 12mm, text(size: 7.5pt, fill: rgb(' + q(accent) + '))[#text(' + q(cover.brand) + ')]); ' +
    footer + '; } })\n';
  const fonts = font === 'serif' ? '("Amiri", "IBM Plex Sans Arabic")' : '("IBM Plex Sans Arabic", "Amiri")';
  const settings = '#set document(title: ' + q(cover.title || p.title) + ', author: ' + q(cover.brand) + ')\n' + page +
    '#set text(font: ' + fonts + ', dir: ' + (rtl ? 'rtl' : 'ltr') + ', lang: "' + (rtl ? 'ar' : 'en') +
    '")\n#set par(leading: ' + (design.id === 'poster' ? '0.82em' : '0.78em') + ')\n';
  const text = (s: string, style: string) => s ? '#text(' + style + ', ' + q(s) + ')\n' : '';
  let front = '';
  if (design.id === 'editorial') {
    front = '#set align(' + align + ')\n#block(inset: (left: 84mm, right: 0mm, top: 0mm, bottom: 0mm))[\n#v(56mm)\n' +
      text(cover.brand, 'size: 11pt, weight: "bold", fill: rgb(' + q(accent) + ')') + '#v(5mm)\n' +
      text(cover.title || p.title, 'size: 30pt, weight: "bold", fill: rgb(' + q(design.ink) + ')') + '#v(4mm)\n' +
      '#line(length: 30mm, stroke: 1.4pt + rgb(' + q(design.secondary) + '))\n#v(4mm)\n' +
      text(cover.subtitle, 'size: 12pt, fill: rgb(' + q(design.ink) + ')') + '#v(5mm)\n' +
      text(cover.website, 'size: 9pt, fill: rgb(' + q(design.ink) + ')') + '#v(8mm)\n' +
      '#box(fill: rgb(' + q(accent) + '), inset: (x: 8pt, y: 4pt), radius: 2pt)[#text(size: 9pt, weight: "bold", fill: white, ' + q(coverDate(cover)) + ')]\n]\n#pagebreak()\n';
  } else if (design.id === 'poster') {
    front = '#set align(' + align + ')\n#block(inset: (left: 0mm, right: 0mm, top: 72mm, bottom: 0mm))[\n' +
      (cover.brand ? '#box(fill: rgb(' + q(design.ink) + '), inset: (x: 8pt, y: 4pt), radius: 2pt)[#text(size: 9.5pt, weight: "bold", fill: rgb(' + q(design.secondary) + '), ' + q(cover.brand) + ')]\n#v(6mm)\n' : '') +
      text(cover.title || p.title, 'size: 37pt, weight: "bold", fill: rgb(' + q(design.ink) + ')') + '#v(4mm)\n' +
      text(cover.subtitle, 'size: 14pt, weight: "bold", fill: rgb(' + q(design.ink) + ')') + '#v(6mm)\n' +
      '#box(fill: rgb(' + q(design.secondary) + '), inset: (x: 9pt, y: 4pt), radius: 2pt)[#text(size: 9.5pt, weight: "bold", fill: rgb(' + q(design.ink) + '), ' + q(coverDate(cover)) + ')]\n]\n#pagebreak()\n';
  } else {
    front = '#set align(' + align + ')\n#block(inset: (left: 0mm, right: 0mm, top: 0mm, bottom: 0mm))[\n#v(116mm)\n' +
      text(cover.brand, 'size: 10pt, weight: "bold", fill: rgb(' + q(accent) + ')') + '#v(4mm)\n' +
      text(cover.title || p.title, 'size: 34pt, weight: "bold", fill: rgb(' + q(design.ink) + ')') + '#v(5mm)\n' +
      text(cover.subtitle, 'size: 12pt, fill: rgb(' + q(design.ink) + ')') + '#v(4mm)\n' +
      text(cover.website, 'size: 9pt, fill: rgb(' + q(design.ink) + ')') + '#v(6mm)\n' +
      text(coverDate(cover), 'size: 9pt, weight: "bold", fill: rgb(' + q(accent) + ')') + ']\n#pagebreak()\n';
  }
  return settings + (p.showCover === false ? '' : front) + '#set align(' + align + ')\n' + lines.join('\n');
}

function modernSource(p: DocumentProject, design: ModernDesign) {
  if (design.id === 'editorial' || design.id === 'poster' || design.id === 'swiss') return featureSource(p, design);
  const doc = new DOMParser().parseFromString(p.content, 'text/html');
  const rtl = /[\u0600-\u06ff]/.test(doc.body.textContent || p.title);
  const cover = p.cover || {title: p.title, brand: '', website: '', subtitle: ''} as Cover;
  const accent = cover.accent && /^#[0-9a-f]{6}$/i.test(cover.accent) ? cover.accent : design.accent;
  const font = cover.font || design.font;
  const align = rtl ? 'right' : 'left';
  const centered = ['aurora', 'orbit', 'terra'].includes(design.id);
  const headingStyle = ['aurora', 'pulse', 'studio'].includes(design.id) ? 'band'
    : ['folio', 'terra', 'prism'].includes(design.id) ? 'rule' : 'marker';
  const tableStyle = ['folio', 'terra'].includes(design.id) ? 'minimal'
    : ['aurora', 'orbit', 'prism'].includes(design.id) ? 'soft' : 'solid';
  const lines: string[] = [];
  let seenChapter = false;
  for (const el of Array.from(doc.body.children)) {
    const tag = el.tagName.toLowerCase();
    const custom = readPdfStyle(el);
    if (tag === 'hr') { lines.push(ruleSource(el)); continue; }
    if (tag === 'img') { const source = pdfImageSource(el); if (source) lines.push(source); continue; }
    if (tag === 'table') { lines.push(styledBlock(el, table(el, rtl, accent, tint(accent), tableStyle))); continue; }
    if (tag === 'ul' || tag === 'ol') {
      const items: string[] = [];
      Array.from(el.children).forEach((li, i) => {
        const prefix = tag === 'ol' ? (i + 1) + '. ' : '• ';
        items.push('#block(inset: (x: 6mm), above: 2pt, below: 3pt)[#text(fill: rgb(' + q(accent) + '))[' +
          '#text(' + q(prefix) + ')]' + marked(li) + ']');
      });
      lines.push(styledBlock(el, items.join('\n')));
      continue;
    }
    if (!el.textContent?.trim()) continue;
    const level = /^h[1-3]$/.test(tag) ? Number(tag[1]) : 0;
    if (level === 1) {
      if (seenChapter) lines.push('#pagebreak(weak: true)');
      seenChapter = true;
    }
    if (level === 1 || level === 2) {
      const icon = sectionIcon(el.textContent || '', design.icon);
      const iconSize = level === 1 ? '7mm' : '5mm';
      const rule = headingStyle === 'band'
        ? ', width: 100%, fill: rgb(' + q(tint(accent)) + '), radius: 4pt, inset: (x: 6pt, y: 5pt)'
        : headingStyle === 'marker'
          ? ', stroke: (' + (rtl ? 'right' : 'left') + ': 2pt + rgb(' + q(accent) + ')), inset: (x: 6pt)'
          : level === 1 ? ', stroke: (bottom: 1.3pt + rgb(' + q(accent) + ')), inset: (bottom: 5pt)' : '';
      const style = textStyle('size: ' + (level === 1 ? '17' : '12') +
        'pt, weight: "bold", fill: rgb(' + q(level === 1 ? design.ink : accent) + ')', custom);
      lines.push(styledBlock(el, '#block(above: 13pt, below: 8pt' + rule + ')[#text(' + style + ')[' +
        '#box[#' + typstSvg(iconArtwork(icon, accent), iconSize) + ']#h(2mm)' + marked(el) + ']]'));
    } else {
      const style = level ? 'size: 10.5pt, weight: "bold", fill: rgb(' + q(accent) + ')' :
        'size: 10.5pt, fill: rgb(' + q(design.ink) + ')';
      const quote = tag === 'blockquote' ? ', stroke: (' + (rtl ? 'right' : 'left') + ': 2pt + rgb(' + q(accent) + ')), inset: (x: 8pt)' : '';
      lines.push(styledBlock(el, '#block(above: ' + (level ? '9' : '4') + 'pt, below: 7pt' + quote +
        ')[#text(' + textStyle(style, custom) + ')[' + marked(el) + ']]'));
    }
  }
  const background = (front: boolean) => 'image(bytes(' + q(pageArtwork(design, front, accent)) +
    '), width: 210mm, height: 297mm, fit: "contain")';
  const page = '#set page(paper: "a4", margin: (x: 18mm, top: 25mm, bottom: 20mm), background: context {' +
    'if counter(page).get().first() == 1 { place(top + left, ' + background(true) + ') } else { place(top + left, ' +
    background(false) + ') } }, foreground: context { if counter(page).get().first() > 1 {' +
    'place(top + right, dx: -18mm, dy: 13mm, text(size: 7.5pt, fill: rgb(' + q(accent) + '))[' +
    '#text(' + q(cover.brand) + ')]); place(bottom + center, dy: -9mm, text(size: 8pt, fill: rgb(' +
    q(design.ink) + '))[#counter(page).display()]); } })\n';
  const fonts = font === 'serif' ? '("Amiri", "IBM Plex Sans Arabic")' :
    '("IBM Plex Sans Arabic", "Amiri")';
  const settings = '#set document(title: ' + q(cover.title || p.title) + ', author: ' + q(cover.brand) + ')\n' + page +
    '#set text(font: ' + fonts + ', dir: ' + (rtl ? 'rtl' : 'ltr') + ', lang: "' + (rtl ? 'ar' : 'en') +
    '")\n#set par(leading: 0.75em)\n';
  const text = (s: string, style: string) => s ? '#text(' + style + ', ' + q(s) + ')\n' : '';
  const badge = ['aurora', 'pulse', 'studio', 'prism'].includes(design.id)
    ? 'fill: rgb(' + q(tint(accent)) + '), radius: 7pt, inset: 5pt'
    : ['orbit', 'terra'].includes(design.id)
      ? 'stroke: 1pt + rgb(' + q(accent) + '), radius: 100%, inset: 5pt'
      : 'inset: 0pt';
  const coverRule = ['folio', 'blueprint', 'prism'].includes(design.id)
    ? '#line(length: 26mm, stroke: 1.6pt + rgb(' + q(accent) + '))\n#v(5mm)\n' : '';
  const titleSize = ['folio', 'terra'].includes(design.id) ? '23' : ['pulse', 'orbit'].includes(design.id) ? '28' : '25';
  const front = '#align(' + (centered ? 'center' : align) + ')[\n#v(51mm)\n#box(' + badge + ')[#' +
    typstSvg(iconArtwork(design.icon, accent), '15mm') + ']\n#v(7mm)\n' + coverRule +
    text(cover.title || p.title, 'size: ' + titleSize + 'pt, weight: "bold", fill: rgb(' + q(design.ink) + ')') +
    '#v(4mm)\n' + text(cover.brand, 'size: 15pt, weight: "bold", fill: rgb(' + q(accent) + ')') +
    '#v(3mm)\n' + text(cover.website, 'size: 9pt, fill: rgb(' + q(design.ink) + ')') +
    '#v(8mm)\n' + text(cover.subtitle, 'size: 11pt, fill: rgb(' + q(design.ink) + ')') +
    '#v(5mm)\n' + text(coverDate(cover), 'size: 9pt, fill: rgb(' + q(accent) + ')') + ']\n#pagebreak()\n';
  return settings + (p.showCover === false ? '' : front) + '#set align(' + align + ')\n' + lines.join('\n');
}
export function typstSource(p: DocumentProject, hasLogo: boolean, assets?: TypstAsset[]) {
  const previousImages = imageRegistry;
  imageRegistry = { map: new Map(), assets: assets || [] };
  try {
  const design = templateDesign(p.template);
  if (design.kind === 'modern') return modernSource(p, design);
  const doc = new DOMParser().parseFromString(p.content, 'text/html');
  const rtl = /[\u0600-\u06ff]/.test(doc.body.textContent || p.title);
  const branded = p.template === 'mhd';
  const cover = p.cover || defaultCover;
  const accent = cover.accent && /^#[0-9a-f]{6}$/i.test(cover.accent) ? cover.accent : null;
  const lines: string[] = [];
  function block(el: Element) {
    const tag = el.tagName.toLowerCase();
    const custom = readPdfStyle(el);
    if (tag === 'hr') { lines.push(ruleSource(el)); return; }
    if (tag === 'img') { const source = pdfImageSource(el); if (source) lines.push(source); return; }
    if (tag === 'table') { lines.push(styledBlock(el, table(el, rtl || branded, accent || (branded ? '#197C68' : '#544779')))); return; }
    if (tag === 'ul' || tag === 'ol') {
      const items: string[] = [];
      Array.from(el.children).forEach((li, i) => {
        const prefix = tag === 'ol' ? (i+1) + '. ' : '• ';
        items.push('#block(inset: (x: 7mm), above: 2pt, below: 3pt)[#text(' + q(prefix) + ')' + marked(li) + ']');
      });
      lines.push(styledBlock(el, items.join('\n')));
      return;
    }
    if (!el.textContent?.trim()) return;
    const level = /^h[1-3]$/.test(tag) ? Number(tag[1]) : 0;
    const style = branded
      ? level === 1 ? 'size: 15pt, weight: "bold", fill: rgb("#213451")'
        : level === 2 ? 'size: 11.5pt, weight: "bold", fill: rgb("' + (accent || '#197C68') + '")'
        : level === 3 ? 'size: 10pt, weight: "bold", fill: rgb("#856226")'
        : 'size: 9.4pt, fill: rgb("#283445")'
      : level ? 'size: ' + (level === 1 ? '19' : '14') + 'pt, weight: "bold", fill: rgb("' + (accent || '#28233f') + '")' : 'size: 11pt';
    const rule = branded && level === 1 ? ', stroke: (bottom: 2pt + rgb("' + (accent || '#47B7AD') + '")), inset: (bottom: 4pt)' : '';
    const icon = level === 1 || level === 2
      ? '#box[#' + typstSvg(iconArtwork(sectionIcon(el.textContent || '', branded ? 'chart' : 'book'),
        accent || (branded ? '#197C68' : '#544779')), level === 1 ? '5mm' : '4mm') + ']#h(1.5mm)' : '';
    const quote = tag === 'blockquote' ? ', stroke: (' + (rtl ? 'right' : 'left') + ': 2pt + rgb("#777777")), inset: (x: 8pt)' : '';
    lines.push(styledBlock(el, '#block(above: ' + (level ? '12pt' : '4pt') + ', below: ' + (level ? '9pt' : '7pt') + rule + quote +
      ')[#text(' + textStyle(style, custom) + ')[' + icon + marked(el) + ']]'));
  }
  Array.from(doc.body.children).forEach(block);
  const bg = branded
    ? 'fill: rgb("#DCE2E8"), background: place(top + left, dx: 10mm, dy: 8mm, rect(width: 190mm, height: 281mm, radius: 9mm, fill: white, stroke: none)), '
    : '';
  const furniture = branded
    ? 'foreground: context { if counter(page).get().first() > 1 { ' +
      (hasLogo ? 'place(top + left, dx: 18mm, dy: 12mm, image("logo.png", width: 30mm, height: 10mm, fit: "contain")); ' : '') +
      'place(top + left, dx: 18mm, dy: 274mm, line(length: 174mm, stroke: 0.6pt + rgb("#E2E7E8"))); ' +
      'place(top + center, dy: 282mm, text(size: 7pt, fill: rgb("#6D7782"))[' + '#text(' + q(cover.brand + '  •  ') + ')#counter(page).display()]); } }'
    : 'footer: context align(center)[#counter(page).display()]';
  const metadata = '#set document(title: ' + q(branded ? cover.title : p.title) + ', author: ' + q(branded ? cover.brand : '') + ')\n';
  const page = '#set page(paper: "a4", margin: (x: 17mm, top: 29mm, bottom: 17mm), ' + bg + furniture + ')\n';
  const font = '#set text(font: ' + (cover.font === 'serif' ? '("Georgia", "Times New Roman", "Tahoma", "IBM Plex Sans Arabic", "Amiri")' : '("Tahoma", "Arial", "IBM Plex Sans Arabic", "Amiri")') + ', dir: ' + (rtl || branded ? 'rtl' : 'ltr') +
    ', lang: "' + (rtl || branded ? 'ar' : 'en') + '")\n#set par(leading: 0.8em)\n';
  let front = '';
  if (branded) {
    const centered = (s: string, style: string) => '#text(' + style + ', ' + q(s) + ')\n';
    front = '#align(center)[\n#v(28mm)\n' +
      (hasLogo ? '#image("logo.png", width: 78mm, height: 26mm, fit: "contain")\n#v(13mm)\n' : '') +
      centered(cover.title, 'size: 21pt, weight: "bold", fill: rgb("#213451")') +
      '#v(4mm)\n' + centered(cover.brand, 'size: 15pt, weight: "bold", fill: rgb("' + (accent || '#197C68') + '")') +
      '#v(4mm)\n' + centered(cover.website, 'size: 9pt, fill: rgb("#6D7782")') +
      '#v(10mm)\n' + centered(cover.subtitle, 'size: 9pt, fill: rgb("#6D7782")') +
      '#v(7mm)\n' + centered(coverDate(cover), 'size: 9pt, fill: rgb("#6D7782")') + ']\n#pagebreak()\n';
  }
  return metadata + page + font + (p.showCover === false ? '' : front) + '#set align(' + (rtl || branded ? 'right' : 'left') + ')\n' + lines.join('\n');
  } finally {
    imageRegistry = previousImages;
  }
}
export async function logoBytes(p: DocumentProject): Promise<number[] | null> {
  if (p.template !== 'mhd') return null;
  const url = logoUrl(p.cover || defaultCover);
  if (!url) return null;
  const response = await fetch(url);
  if (!response.ok) throw Error('تعذر قراءة الشعار');
  return Array.from(new Uint8Array(await response.arrayBuffer()));
}
