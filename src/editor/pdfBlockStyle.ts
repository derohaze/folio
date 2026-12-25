export type PdfBlockStyle = {
  color?: string;
  background?: string;
  align?: 'left' | 'center' | 'right' | 'justify';
  size?: number;
  spacing?: number;
};

export function normalizePdfStyle(value: unknown): PdfBlockStyle {
  if (!value || typeof value !== 'object') return {};
  const v = value as Record<string, unknown>, result: PdfBlockStyle = {};
  for (const key of ['color', 'background'] as const) {
    if (typeof v[key] === 'string' && /^#[0-9a-f]{6}$/i.test(v[key])) result[key] = v[key].toLowerCase();
  }
  if (['left', 'center', 'right', 'justify'].includes(String(v.align))) result.align = v.align as PdfBlockStyle['align'];
  if (typeof v.size === 'number' && Number.isFinite(v.size)) result.size = Math.max(7, Math.min(36, Math.round(v.size)));
  if (typeof v.spacing === 'number' && Number.isFinite(v.spacing)) result.spacing = Math.max(0, Math.min(24, Math.round(v.spacing)));
  return result;
}
export function readPdfStyle(el: Element): PdfBlockStyle {
  try { return normalizePdfStyle(JSON.parse(el.getAttribute('data-pdf-style') || '{}')); }
  catch { return {}; }
}
export function styleCss(s: PdfBlockStyle): string {
  return [
    s.color && 'color:' + s.color,
    s.color && '--pdf-block-color:' + s.color,
    s.background && 'background-color:' + s.background,
    s.background && '--pdf-block-bg:' + s.background,
    s.align && 'text-align:' + s.align,
    s.align && '--pdf-block-align:' + s.align,
    s.size && 'font-size:' + s.size + 'pt',
    s.spacing !== undefined && 'margin-bottom:' + s.spacing + 'pt',
  ].filter(Boolean).join(';');
}
