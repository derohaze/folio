import type { WordBlock, WordCardStyle, WordCoverStyle, WordDocument, WordFont, WordHeadingStyle, WordTableStyle, WordTemplate } from '../word/wordTypes';
import type { ExcelSheet, ExcelTemplate } from '../excel/excelTypes';

// Identities adapted from the Arabic Templates Pack (12 identities × PDF, Word and Excel).
export const packIds = [
  'pack-midnight', 'pack-emerald', 'pack-blackgold', 'pack-terracotta', 'pack-violet', 'pack-sunset',
  'pack-teal', 'pack-brutalist', 'pack-orange', 'pack-olive', 'pack-crimson', 'pack-sky',
] as const;
export type PackId = typeof packIds[number];

export type PackIdentity = {
  id: PackId; label: string; description: string; accent: string; secondary: string; ink: string;
  icon: 'globe' | 'sparkles' | 'layers' | 'leaf' | 'book' | 'chart' | 'target' | 'idea' | 'compass' | 'briefcase';
  font: 'sans' | 'serif';
  word: { coverStyle: WordCoverStyle; headingStyle: WordHeadingStyle; tableStyle: WordTableStyle; cardStyle: WordCardStyle };
  titleAr: string; titleEn: string; sheetAr: string; sheetEn: string;
  introAr: string; introEn: string; closingAr: string; closingEn: string;
};

export const packIdentities: PackIdentity[] = [
  {
    id: 'pack-midnight', label: 'Midnight Report', description: 'Dark blue performance report identity with cyan and green accents',
    accent: '#2563eb', secondary: '#22d3ee', ink: '#0f1b33', icon: 'chart', font: 'sans',
    word: { coverStyle: 'obsidian', headingStyle: 'block', tableStyle: 'soft', cardStyle: 'dark' },
    titleAr: 'تقرير الأداء الرقمي', titleEn: 'Digital Performance Report', sheetAr: 'الأداء', sheetEn: 'Report',
    introAr: 'ملخص النتائج والمؤشرات الرئيسية وخطة التحسين للفترة القادمة.',
    introEn: 'A summary of results, key indicators and the improvement plan for the next period.',
    closingAr: 'قياس المؤشرات أسبوعيًا يساعد على اكتشاف الفرص قبل أن تتحول إلى تحديات.',
    closingEn: 'Measuring indicators weekly helps catch opportunities before they become challenges.',
  },
  {
    id: 'pack-emerald', label: 'Emerald Project Proposal', description: 'Deep emerald project proposal identity with warm gold details',
    accent: '#047857', secondary: '#d9b26f', ink: '#063b2d', icon: 'leaf', font: 'sans',
    word: { coverStyle: 'wave', headingStyle: 'band', tableStyle: 'soft', cardStyle: 'tint' },
    titleAr: 'عرض مشروع التوسع', titleEn: 'Expansion Project Proposal', sheetAr: 'المشروع', sheetEn: 'Proposal',
    introAr: 'نظرة متكاملة على أهداف المشروع ونطاق العمل والجدول الزمني والميزانية المقترحة.',
    introEn: 'A complete view of the project goals, scope, timeline and proposed budget.',
    closingAr: 'اعتماد النطاق مبكرًا يقلل التغييرات ويسرّع تسليم المخرجات في موعدها.',
    closingEn: 'Approving the scope early reduces changes and keeps delivery on schedule.',
  },
  {
    id: 'pack-blackgold', label: 'Black & Gold Company Profile', description: 'Premium black and gold company profile identity with serif headings',
    accent: '#8a6a2f', secondary: '#c9a45c', ink: '#1c1a17', icon: 'briefcase', font: 'serif',
    word: { coverStyle: 'band', headingStyle: 'rule', tableStyle: 'boxed', cardStyle: 'outline' },
    titleAr: 'بروفايل الشركة', titleEn: 'Company Profile', sheetAr: 'البروفايل', sheetEn: 'Profile',
    introAr: 'تعريف بالشركة وخدماتها وأبرز إنجازاتها وقيمها التي تقود عملها.',
    introEn: 'An introduction to the company, its services, key achievements and values.',
    closingAr: 'الثقة تُبنى بالتزام واضح بالجودة ونتائج يمكن قياسها مع كل مشروع.',
    closingEn: 'Trust is built through a clear commitment to quality and measurable results.',
  },
  {
    id: 'pack-terracotta', label: 'Terracotta Quote', description: 'Warm terracotta price quote identity with bold amber highlights',
    accent: '#c4552d', secondary: '#e9a13b', ink: '#33211b', icon: 'layers', font: 'sans',
    word: { coverStyle: 'blocks', headingStyle: 'block', tableStyle: 'soft', cardStyle: 'solid' },
    titleAr: 'عرض سعر الخدمات', titleEn: 'Services Price Quote', sheetAr: 'عرض السعر', sheetEn: 'Quote',
    introAr: 'تفاصيل البنود والأسعار والشروط والمدة المقترحة لتنفيذ الأعمال المطلوبة.',
    introEn: 'Line items, prices, terms and the proposed duration for the requested work.',
    closingAr: 'الأسعار سارية لمدة خمسة عشر يومًا من تاريخ الإصدار وقابلة للتأكيد بموافقتكم.',
    closingEn: 'Prices are valid for fifteen days from the issue date and confirmed on your approval.',
  },
  {
    id: 'pack-violet', label: 'Violet Invoice', description: 'Clean violet invoice identity with soft lavender surfaces',
    accent: '#6d28d9', secondary: '#c4b5fd', ink: '#241b3a', icon: 'layers', font: 'sans',
    word: { coverStyle: 'frame', headingStyle: 'marker', tableStyle: 'solid', cardStyle: 'tint' },
    titleAr: 'فاتورة المبيعات', titleEn: 'Sales Invoice', sheetAr: 'الفاتورة', sheetEn: 'Invoice',
    introAr: 'فاتورة مفصلة بالبنود والكميات والأسعار والضريبة والإجمالي المستحق.',
    introEn: 'A detailed invoice with items, quantities, prices, tax and the total due.',
    closingAr: 'يرجى إرسال إشعار التحويل خلال خمسة عشر يومًا من تاريخ الفاتورة.',
    closingEn: 'Please send the transfer notice within fifteen days of the invoice date.',
  },
  {
    id: 'pack-sunset', label: 'Sunset Marketing Plan', description: 'Vibrant fuchsia and orange marketing plan identity with bold titles',
    accent: '#e0246f', secondary: '#ff8a3d', ink: '#2a1030', icon: 'target', font: 'sans',
    word: { coverStyle: 'poster', headingStyle: 'block', tableStyle: 'minimal', cardStyle: 'solid' },
    titleAr: 'الخطة التسويقية', titleEn: 'Marketing Plan', sheetAr: 'التسويق', sheetEn: 'Marketing',
    introAr: 'أهداف الحملة والجمهور المستهدف والقنوات والميزانية وجدول التنفيذ.',
    introEn: 'Campaign goals, target audience, channels, budget and execution schedule.',
    closingAr: 'مراجعة نتائج الحملة أسبوعيًا تسمح بإعادة توزيع الميزانية على القنوات الأفضل.',
    closingEn: 'Reviewing campaign results weekly lets you move budget to the best channels.',
  },
  {
    id: 'pack-teal', label: 'Teal Financial Report', description: 'Swiss teal financial report identity with structured tables',
    accent: '#0f766e', secondary: '#5eead4', ink: '#10201f', icon: 'chart', font: 'sans',
    word: { coverStyle: 'sidebar', headingStyle: 'rule', tableStyle: 'boxed', cardStyle: 'outline' },
    titleAr: 'التقرير المالي', titleEn: 'Financial Report', sheetAr: 'المالي', sheetEn: 'Finance',
    introAr: 'قائمة بالإيرادات والمصروفات والنتائج المالية خلال الفترة المحددة.',
    introEn: 'Revenue, expenses and financial results for the selected period.',
    closingAr: 'مقارنة الفعلي بالمخطط شهريًا تدعم قرارات تشغيلية أكثر دقة.',
    closingEn: 'Comparing actuals with the plan each month supports better operating decisions.',
  },
  {
    id: 'pack-brutalist', label: 'Brutalist Meeting Minutes', description: 'Bold yellow brutalist meeting minutes identity with bright blocks',
    accent: '#b58900', secondary: '#ff6b6b', ink: '#111113', icon: 'layers', font: 'sans',
    word: { coverStyle: 'frame', headingStyle: 'block', tableStyle: 'solid', cardStyle: 'solid' },
    titleAr: 'محضر الاجتماع', titleEn: 'Meeting Minutes', sheetAr: 'المحضر', sheetEn: 'Minutes',
    introAr: 'سجل مختصر للحضور والقرارات والمهام المطلوبة ومواعيد المتابعة.',
    introEn: 'A short record of attendees, decisions, action items and follow-up dates.',
    closingAr: 'توزيع المحضر على الحضور فورًا يضمن وضوح المسؤوليات والمواعيد.',
    closingEn: 'Sharing the minutes right away keeps owners and deadlines clear.',
  },
  {
    id: 'pack-orange', label: 'Orange Project Tracker', description: 'Orange and charcoal project tracker identity with status chips',
    accent: '#f97316', secondary: '#fde0c8', ink: '#2b2018', icon: 'idea', font: 'sans',
    word: { coverStyle: 'band', headingStyle: 'band', tableStyle: 'soft', cardStyle: 'tint' },
    titleAr: 'متابعة المشروع', titleEn: 'Project Tracker', sheetAr: 'المتابعة', sheetEn: 'Tracker',
    introAr: 'حالة المراحل والمهام والمسؤولين والمواعيد ونسبة الإنجاز الحالية.',
    introEn: 'Status of phases, tasks, owners, dates and current completion.',
    closingAr: 'تحديث حالة المهام دوريًا يجعل المخاطر واضحة قبل موعد التسليم.',
    closingEn: 'Updating task status regularly makes risks visible before the deadline.',
  },
  {
    id: 'pack-olive', label: 'Olive Feasibility Study', description: 'Classic olive feasibility study identity with warm cream tones',
    accent: '#46552b', secondary: '#b5652b', ink: '#2c2a20', icon: 'book', font: 'serif',
    word: { coverStyle: 'minimal', headingStyle: 'rule', tableStyle: 'boxed', cardStyle: 'outline' },
    titleAr: 'دراسة الجدوى', titleEn: 'Feasibility Study', sheetAr: 'الجدوى', sheetEn: 'Feasibility',
    introAr: 'تقييم التكاليف والإيرادات المتوقعة والعائد على الاستثمار للمشروع المقترح.',
    introEn: 'An assessment of costs, expected revenue and return on investment for the proposal.',
    closingAr: 'النتائج تقديرية وتعتمد على افتراضات السوق المذكورة في المنهجية.',
    closingEn: 'Figures are estimates based on the market assumptions listed in the methodology.',
  },
  {
    id: 'pack-crimson', label: 'Crimson Sales Report', description: 'Crimson sales report identity with strong contrast and dark panels',
    accent: '#b3122f', secondary: '#ff8098', ink: '#17131a', icon: 'chart', font: 'sans',
    word: { coverStyle: 'blocks', headingStyle: 'marker', tableStyle: 'solid', cardStyle: 'tint' },
    titleAr: 'تقرير المبيعات', titleEn: 'Sales Report', sheetAr: 'المبيعات', sheetEn: 'Sales',
    introAr: 'ملخص المبيعات حسب المنطقة والمنتج ومقارنتها بالفترة السابقة.',
    introEn: 'Sales summary by region and product, compared with the previous period.',
    closingAr: 'تحليل الفجوات بين المناطق يساعد على تحديد أولويات التوسع القادمة.',
    closingEn: 'Comparing gaps between regions helps set the next expansion priorities.',
  },
  {
    id: 'pack-sky', label: 'Sky HR Report', description: 'Soft sky blue HR report identity with pastel cards',
    accent: '#0ea5e9', secondary: '#fbbf24', ink: '#173b52', icon: 'compass', font: 'sans',
    word: { coverStyle: 'wave', headingStyle: 'marker', tableStyle: 'soft', cardStyle: 'tint' },
    titleAr: 'تقرير الموارد البشرية', titleEn: 'HR Report', sheetAr: 'الموارد', sheetEn: 'HR',
    introAr: 'نظرة على عدد الموظفين والتدريب والرضا الوظيفي ومعدل الاستبقاء.',
    introEn: 'An overview of headcount, training, satisfaction and retention.',
    closingAr: 'الاستثمار في التدريب المنتظم ينعكس مباشرة على الأداء والاستبقاء.',
    closingEn: 'Investing in regular training directly improves performance and retention.',
  },
];

export function packIdentity(id?: string): PackIdentity | undefined {
  return packIdentities.find(item => item.id === id);
}

const copy = {
  ar: {
    overview: 'نظرة عامة', details: 'التفاصيل', highlights: 'أبرز النقاط', kpi: 'المؤشر الرئيسي', result: 'النتيجة', target: 'الهدف',
    item: 'البند', plan: 'المخطط', actual: 'الفعلي', status: 'الحالة', itemOne: 'البند الأول', itemTwo: 'البند الثاني', itemThree: 'البند الثالث',
    done: 'مكتمل', active: 'قيد التنفيذ', planned: 'مخطط', company: 'شركة الأفق للتقنية', sample: 'نموذج جاهز للتعديل بالكامل',
    date: 'ديسمبر 2026', author: 'شركة الأفق للتقنية', title: 'العنوان', titleText: 'نص توضيحي قصير',
    bullet1: 'معلومات واضحة ومنظمة يسهل متابعتها.', bullet2: 'أرقام محدثة تدعم اتخاذ القرار.', bullet3: 'خطوات عملية قابلة للتنفيذ.',
    rec1: 'مراجعة النتائج مع الفريق بشكل دوري.', rec2: 'تحديث البيانات قبل كل اجتماع.', rec3: 'متابعة الإجراءات التصحيحية حتى الإغلاق.',
    summary: 'خلاصة', recommendations: 'التوصيات', price: 'السعر', qty: 'الكمية', total: 'الإجمالي',
    rowItem: (n: string) => 'البند ' + n, note: 'عدّل الخلايا مباشرة أو من شريط الصيغة. الإجماليات محسوبة تلقائيًا.',
  },
  en: {
    overview: 'Overview', details: 'Details', highlights: 'Highlights', kpi: 'Main KPI', result: 'Result', target: 'Target',
    item: 'Item', plan: 'Planned', actual: 'Actual', status: 'Status', itemOne: 'Item one', itemTwo: 'Item two', itemThree: 'Item three',
    done: 'Complete', active: 'In progress', planned: 'Planned', company: 'Ofoq Tech', sample: 'Fully editable sample template',
    date: 'December 2026', author: 'Ofoq Tech', title: 'Title', titleText: 'Short supporting text',
    bullet1: 'Clear, organised information that is easy to follow.', bullet2: 'Updated figures that support decisions.', bullet3: 'Practical steps that can be executed.',
    rec1: 'Review results with the team on a regular basis.', rec2: 'Update the data before each meeting.', rec3: 'Follow corrective actions through to closure.',
    summary: 'Summary', recommendations: 'Recommendations', price: 'Price', qty: 'Quantity', total: 'Total',
    rowItem: (n: string) => 'Item ' + n, note: 'Edit cells directly or from the formula bar. Totals are calculated automatically.',
  },
};

const rowNumbers = ['1', '2', '3', '4'];
const itemNamesAr = ['البند الأول', 'البند الثاني', 'البند الثالث', 'البند الرابع'];
const itemNamesEn = ['Item one', 'Item two', 'Item three', 'Item four'];

let seq = 0;
const nid = () => 'pk' + (++seq);

export function packWordDocument(identity: PackIdentity, language: string = 'ar'): WordDocument {
  const ar = language === 'ar';
  const c = ar ? copy.ar : copy.en;
  const title = ar ? identity.titleAr : identity.titleEn;
  const intro = ar ? identity.introAr : identity.introEn;
  const closing = ar ? identity.closingAr : identity.closingEn;
  const items = ar ? itemNamesAr : itemNamesEn;
  const blocks: WordBlock[] = [
    { id: nid(), type: 'heading', level: 1, text: c.overview },
    { id: nid(), type: 'text', text: intro },
    { id: nid(), type: 'cards', items: [{ label: c.kpi, value: '2,480' }, { label: c.result, value: '+18%' }, { label: c.target, value: '4.6 / 5' }] },
    { id: nid(), type: 'heading', level: 1, text: c.details },
    { id: nid(), type: 'table', headers: [c.item, c.plan, c.actual, c.status], rows: [
      [items[0], '12,400', '11,070', c.done], [items[1], '8,200', '7,450', c.active], [items[2], '310', '285', c.planned],
    ] },
    { id: nid(), type: 'heading', level: 1, text: c.highlights },
    { id: nid(), type: 'bullets', items: [c.bullet1, c.bullet2, c.bullet3] },
    { id: nid(), type: 'callout', title: c.summary, text: closing },
    { id: nid(), type: 'heading', level: 1, text: c.recommendations },
    { id: nid(), type: 'numbers', items: [c.rec1, c.rec2, c.rec3] },
    { id: nid(), type: 'signature', items: [{ name: ar ? 'سارة أحمد' : 'Sarah Ahmed', role: ar ? 'مديرة المنتج' : 'Product Manager' }, { name: ar ? 'محمد العتيبي' : 'Mohammed Alotaibi', role: ar ? 'رئيس قسم التحليلات' : 'Head of Analytics' }] },
  ];
  return {
    themeId: identity.id, blocks, showCover: true,
    cover: { title, subtitle: intro, author: c.author, date: c.date },
    header: c.company, footer: title,
  };
}

export function packWordTemplates(): WordTemplate[] {
  return packIdentities.map(identity => {
    const doc = packWordDocument(identity, 'ar');
    return {
      id: identity.id, label: identity.label, description: identity.description,
      accent: identity.accent, secondary: identity.secondary, ink: identity.ink, font: identity.font as WordFont,
      ...identity.word, showCover: true, header: doc.header, footer: doc.footer, cover: doc.cover, blocks: doc.blocks,
    };
  });
}

export function packSheet(identity: PackIdentity, language: string = 'ar'): ExcelSheet {
  const ar = language === 'ar';
  const c = ar ? copy.ar : copy.en;
  const title = ar ? identity.titleAr : identity.titleEn;
  const items = ar ? itemNamesAr : itemNamesEn;
  const cell = (v: string | number | undefined, s: string) => ({ v, s } as ExcelSheet['rows'][number][number]);
  const row = (cols: number, cells: Record<number, ReturnType<typeof cell>>) => Array.from({ length: cols }, (_, i) => cells[i] ?? {});
  return {
    name: ar ? identity.sheetAr : identity.sheetEn,
    columns: [30, 12, 14, 16],
    freezeRows: 3,
    rowHeights: { 0: 32, 2: 24 },
    rows: [
      row(4, { 0: cell(title, 'title') }),
      row(4, {}),
      row(4, { 0: cell(c.item, 'header'), 1: cell(c.qty, 'header'), 2: cell(c.price, 'header'), 3: cell(c.total, 'header') }),
      ...rowNumbers.map((_, i) => row(4, {
        0: cell(items[i], i % 2 ? 'cellAlt' : 'cell'), 1: cell(i + 1, i % 2 ? 'intAlt' : 'int'),
        2: cell(String(500 + i * 250), i % 2 ? 'moneyAlt' : 'money'), 3: cell(`=B${4 + i}*C${4 + i}`, i % 2 ? 'moneyAlt' : 'money'),
      })),
      row(4, { 0: cell(c.total, 'totalLabel'), 3: cell('=SUM(D4:D7)', 'totalNum') }),
      row(4, {}),
      row(4, { 0: cell(c.note, 'note') }),
    ],
    merges: [{ r: 0, c: 0, rs: 1, cs: 4 }, { r: 7, c: 0, rs: 1, cs: 4 }],
  };
}

export function packExcelTemplates(): ExcelTemplate[] {
  return packIdentities.map(identity => ({
    id: identity.id, label: identity.label, description: identity.description,
    accent: identity.accent, secondary: identity.secondary, ink: identity.ink, font: identity.font,
    sheets: [packSheet(identity, 'ar')],
  }));
}

export function packPdfContent(identity: PackIdentity, language: string = 'ar'): string {
  const ar = language === 'ar';
  const c = ar ? copy.ar : copy.en;
  const title = ar ? identity.titleAr : identity.titleEn;
  const intro = ar ? identity.introAr : identity.introEn;
  const closing = ar ? identity.closingAr : identity.closingEn;
  const items = ar ? itemNamesAr : itemNamesEn;
  const status = [c.done, c.active, c.planned];
  return `<h1>${title}</h1><p>${intro}</p><h2>${c.overview}</h2>` +
    `<p>${c.bullet1} ${c.bullet2}</p>` +
    `<table><tbody><tr><th>${c.item}</th><th>${c.plan}</th><th>${c.actual}</th><th>${c.status}</th></tr>` +
    items.slice(0, 3).map((item, i) => `<tr><td>${item}</td><td>${['12,400', '8,200', '310'][i]}</td><td>${['11,070', '7,450', '285'][i]}</td><td>${status[i]}</td></tr>`).join('') +
    `</tbody></table><h2>${c.highlights}</h2><ul><li>${c.bullet1}</li><li>${c.bullet2}</li><li>${c.bullet3}</li></ul>` +
    `<h2>${c.recommendations}</h2><ol><li>${c.rec1}</li><li>${c.rec2}</li><li>${c.rec3}</li></ol><p>${closing}</p>`;
}
