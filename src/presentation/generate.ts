import { type Deck, type DeckElement, type DeckSource, type Slide, sourceOf, SLIDE_WIDTH } from './deck';

export function isPresentationRequest(text: string) {
  return /عرض(?:ًا|اً|ا)?\s*(?:تقديمي|شرائح|عن\s|حول\s|(?:من\s*)?[٠-٩0-9]+\s*شريح)|بر[يى]ز[ي]?نت[ي]?شن|باور\s*بو[يى]نت|بور\s*بوينت|سلايد|[٠-٩0-9]+\s*(?:شرائح|شريح[ةه])|\b(?:presentations?|slides?|slide deck|power\s*point|pptx?)\b/i.test(text);
}
export function requestedSlideCount(brief: string, fallback = 12) {
  const normalized = brief.replace(/[٠-٩]/g, c => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)));
  const match = /(\d+)\s*(?:شريح[ةه]|شرائح|سلايد|slides?\b|صفحة عرض)/i.exec(normalized);
  return match ? Number(match[1]) : fallback;
}
export function createDeck(source: DeckSource, options: {title: string; language: 'ar'|'en'; count: number; logo?: string; accent?: string}): Deck {
  const {title, language, count, logo} = options;
  const accent = /^#[0-9a-f]{6}$/i.test(options.accent || '') ? options.accent! : '#3158A6';
  if (!title.trim() || !Number.isInteger(count) || count < 5 || count > 100) throw Error('Choose a title and 5–100 slides.');
  const ar = language === 'ar', tr = (a: string, e: string) => ar ? a : e;
  const ids = source.rows.map(r => r.id), n = ids.length;
  if (count > 2*n + 4) throw Error('Add more source rows for the requested number of slides.');
  const slides: Slide[] = [];
  const ink = '#18253B', muted = '#46576D';
  let serial = 0;
  const text = (value: string, x: number, y: number, w: number, h: number, size: number, color = ink, bold = false,
    binding?: Extract<DeckElement, {type:'text'}>['binding']): DeckElement =>
    ({id:'e' + (++serial), type:'text', x:ar && x < 1 && y >= 1.7 && y < 6.8 ? SLIDE_WIDTH-x-w : x,
      y,w,h,text:value,size,color,bold,binding,align:ar ? 'right' : 'left'});
  const chart = (rowIds: string[], kind: 'line'|'column' = 'column'): DeckElement =>
    ({id:'e' + (++serial), type:'chart', x:1.1,y:1.7,w:11.1,h:4.9,chartType:kind,
      seriesId:'sales',rowIds, color:accent,pointColors:{}});
  const add = (layout: string, heading: string, elements: DeckElement[]) => {
    const id = 's' + (slides.length + 1);
    const header = text(heading, .65,.38,11.2,1,28,ink,true);
    const footer = text(tr('المصدر · ', 'Source · '), .65,7.02,11.8,.3,11,muted);
    if (footer.type === 'text') footer.slideNumber = true;
    const logoEl: DeckElement[] = logo ? [{id:'e' + (++serial),type:'logo',x:12.15,y:.38,w:.65,h:.65}] : [];
    slides.push({id,layout,background:'#FFFFFF',elements:[header,...elements,...logoEl,footer]});
  };
  const valueLabel = source.valueLabel || tr('القيم','Values');
  add('cover', title.trim(), [text(tr('تحليل البيانات', 'Data analysis'), .85,2.45,10,1,24,accent,true),
    text(source.name, .85,3.55,10,.8,19,muted)]);
  add('summary', tr('الملخص التنفيذي', 'Executive summary'), [
    text(tr('إجمالي القيم', 'Total value'), .8,1.8,5,.6,18,muted),
    text('',.8,2.5,5,1.1,36,accent,true,{kind:'total',rowIds:ids,suffix:source.unit ? ' ' + source.unit : ''}),
    text(tr('عدد الفترات', 'Number of periods') + '  ' + n, .8,4.4,6,.8,22,ink,true),
    text(tr('تستند المؤشرات إلى النطاق المحدد في ملف المصدر.', 'Metrics use the selected source range.'), .8,5.5,10,.7,17,muted)]);
  add('chart', tr('اتجاه ', 'Trend · ') + valueLabel, [chart(ids,'line')]);
  add('comparison', tr('مقارنة الفترات', 'Period comparison'), [chart(ids)]);
  const details = source.rows.map(row => ({
    layout:'metric', heading:tr('تفاصيل ', 'Details · ') + row.label,
    elements:[text(row.label,.85,2,5,.7,20,muted), text('',.85,2.9,8,1.3,36,accent,true,
      {kind:'value',rowIds:[row.id],suffix:source.unit ? ' ' + source.unit : ''})],
  }));
  const changes = source.rows.slice(1).map((row, i) => ({
    layout:'growth', heading:tr('التغير إلى ', 'Change to ') + row.label,
    elements:[text(source.rows[i].label + ' → ' + row.label,.85,1.95,10,.8,22,muted),
      text('',.85,3,8,1.2,36,accent,true,{kind:'growth',rowIds:[source.rows[i].id,row.id]})],
  }));
  // Alternate period details and comparisons, keeping every slide tied to source data.
  const analysis = details.flatMap((item,i) => changes[i] ? [item,changes[i]] : [item]);
  for (const item of analysis) {
    if (slides.length >= count - 1) break;
    add(item.layout,item.heading,item.elements);
  }
  add('conclusion', tr('الخلاصة', 'Conclusion'), [
    text(tr('إجمالي الفترات المعروضة', 'Total for the displayed periods'), .85,2,10,.8,22,muted),
    text('',.85,3,9,1.2,36,accent,true,{kind:'total',rowIds:ids,suffix:source.unit ? ' ' + source.unit : ''})]);
  const deck: Deck = {version:1, revision:0, language, slides:[], sourceKey:source.fingerprint,
    sources:{[source.fingerprint]:source}, logo, accent, undo:[],redo:[],applied:[],
    generation:{plan:slides,next:0}};
  if (sourceOf(deck) !== source || slides.length !== count) throw Error('Insufficient source data for this slide count.');
  return deck;
}
