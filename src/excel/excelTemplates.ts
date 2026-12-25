import { cloneSheets, type ExcelCell, type ExcelDesign, type ExcelSheet, type ExcelStyleName, type ExcelTemplate, type ExcelWorkbook } from './excelTypes';
import { packExcelTemplates, packIdentity, packSheet } from '../templates/packTemplates';

// Original, locally drawn spreadsheet templates. Numbers and formulas are live:
// editing a cell in the editor updates the preview and the exported workbook.
const c = (v: string | number | undefined, s?: ExcelStyleName): ExcelCell => (v === undefined ? { s } : { v, s });
const r = (columns: number, cells: Record<number, ExcelCell>): ExcelCell[] =>
  Array.from({ length: columns }, (_, index) => cells[index] || {});
const alt = (base: 'cell' | 'money' | 'int' | 'percent', index: number): ExcelStyleName =>
  (index % 2 ? base + 'Alt' : base) as ExcelStyleName;

const budgetRows: [string, number, number][] = [
  ['السكن', 4500, 4500], ['الطعام', 1800, 1650], ['المواصلات', 900, 980],
  ['الاشتراكات الرقمية', 400, 460], ['الترفيه', 600, 520], ['الادخار', 2000, 2000],
];

const expenseRows: [string, string, string, string, number][] = [
  ['2026-12-02', 'إيجار المكتب', 'تشغيل', 'تحويل بنكي', 4500],
  ['2026-12-03', 'اشتراك الإنترنت', 'خدمات', 'بطاقة', 350],
  ['2026-12-05', 'مستلزمات مكتبية', 'تشغيل', 'نقدًا', 275],
  ['2026-12-08', 'حملة إعلانية', 'تسويق', 'بطاقة', 1800],
  ['2026-12-11', 'اشتراك برامج التصميم', 'برمجيات', 'بطاقة', 620],
  ['2026-12-15', 'ضيافة اجتماع العملاء', 'تشغيل', 'نقدًا', 180],
  ['2026-12-18', 'شحن أجهزة', 'لوجستيات', 'بطاقة', 240],
  ['2026-12-21', 'صيانة أجهزة', 'تشغيل', 'تحويل بنكي', 500],
];

const invoiceRows: [string, string, number, number][] = [
  ['1', 'تصميم هوية بصرية كاملة', 1, 6500],
  ['2', 'تطوير موقع تعريفي', 1, 4800],
  ['3', 'إدارة حملة إعلانية (شهر)', 2, 1500],
  ['4', 'دعم فني شهري', 1, 900],
];

const planRows: [string, string, string, string, number, number, string, ExcelStyleName][] = [
  ['تحليل المتطلبات', 'سارة أحمد', '2027-01-05', '2027-01-12', 7, 1, 'مكتمل', 'badgeGood'],
  ['تصميم تجربة المستخدم', 'منى خالد', '2027-01-13', '2027-01-25', 12, 0.8, 'قيد التنفيذ', 'badgeWarn'],
  ['تطوير الواجهة الأمامية', 'أحمد محمود', '2027-01-26', '2027-02-20', 25, 0.4, 'قيد التنفيذ', 'badgeWarn'],
  ['تطوير الخدمات الخلفية', 'خالد حسن', '2027-02-01', '2027-02-28', 27, 0.25, 'قيد التنفيذ', 'badgeWarn'],
  ['اختبار وضمان الجودة', 'هدى علي', '2027-03-01', '2027-03-12', 11, 0, 'مخطط', 'badgeInfo'],
  ['إعداد المحتوى', 'ليلى محمد', '2027-02-15', '2027-03-05', 18, 0.1, 'مخطط', 'badgeInfo'],
  ['الإطلاق والتسليم', 'سارة أحمد', '2027-03-15', '2027-03-20', 5, 0, 'مخطط', 'badgeInfo'],
];

const dashRows: [string, number, number, number][] = [
  ['يناير', 120000, 74000, 142], ['فبراير', 135000, 81000, 168], ['مارس', 128000, 79500, 155],
  ['أبريل', 152000, 88000, 190], ['مايو', 164000, 92000, 205], ['يونيو', 178000, 99000, 224],
];

const budgetSheet: ExcelSheet = {
  name: 'الميزانية', columns: [26, 16, 16, 16, 14], freezeRows: 4,
  rowHeights: { 0: 32, 3: 24, 12: 22 },
  rows: [
    r(5, { 0: c('الميزانية الشهرية', 'title'), 4: c('ديسمبر 2026', 'subtitle') }),
    r(5, { 0: c('خطة المصروفات الشهرية — شركة الأفق', 'subtitle') }),
    r(5, {}),
    r(5, { 0: c('البند', 'header'), 1: c('المخطط', 'header'), 2: c('الفعلي', 'header'), 3: c('الفرق', 'header'), 4: c('النسبة', 'header') }),
    ...budgetRows.map(([label, planned, actual], i) => {
      const row = i + 5;
      return r(5, {
        0: c(label, alt('cell', i)), 1: c(planned, alt('money', i)), 2: c(actual, alt('money', i)),
        3: c(`=B${row}-C${row}`, alt('money', i)),
        4: c(`=IF(B${row}=0,0,C${row}/B${row})`, alt('percent', i)),
      });
    }),
    r(5, {
      0: c('الإجمالي', 'totalLabel'), 1: c('=SUM(B5:B10)', 'totalNum'), 2: c('=SUM(C5:C10)', 'totalNum'),
      3: c('=SUM(B5:B10)-SUM(C5:C10)', 'totalNum'),
      4: c('=IF(SUM(B5:B10)=0,0,SUM(C5:C10)/SUM(B5:B10))', 'totalPct'),
    }),
    r(5, {}),
    r(5, { 0: c('ملاحظات', 'section') }),
    r(5, { 0: c('تُحدَّث أعمدة «المخطط» و«الفعلي» شهريًا، وتُحسب الفروق والنسب تلقائيًا. استخدم زر «إضافة صف» لإضافة بند جديد.', 'note') }),
    r(5, {}),
  ],
  merges: [
    { r: 0, c: 0, rs: 1, cs: 3 }, { r: 1, c: 0, rs: 1, cs: 4 },
    { r: 12, c: 0, rs: 1, cs: 5 }, { r: 13, c: 0, rs: 1, cs: 5 },
  ],
};

const invoiceSheet: ExcelSheet = {
  name: 'الفاتورة', columns: [6, 32, 12, 18, 18],
  rowHeights: { 0: 34, 9: 24, 16: 26 },
  rows: [
    r(5, { 0: c('فاتورة', 'title'), 3: c('رقم الفاتورة', 'subtitle'), 4: c('INV-2026-014', 'strong') }),
    r(5, { 0: c('شركة الأفق للتقنية', 'subtitle'), 3: c('التاريخ', 'subtitle'), 4: c('24 ديسمبر 2026', 'subtitle') }),
    r(5, { 0: c('الرياض — المملكة العربية السعودية', 'subtitle'), 3: c('تاريخ الاستحقاق', 'subtitle'), 4: c('7 يناير 2027', 'subtitle') }),
    r(5, {}),
    r(5, { 0: c('بيانات العميل', 'section'), 3: c('تفاصيل الدفع', 'section') }),
    r(5, { 0: c('شركة النور للتجارة', 'strong'), 3: c('التحويل البنكي', 'cell') }),
    r(5, { 0: c('الرياض — المملكة العربية السعودية', 'subtitle'), 3: c('IBAN: SA03 8000 0000 6080 1016 7519', 'subtitle') }),
    r(5, { 0: c('الرقم الضريبي: 300123456700003', 'subtitle'), 3: c('مدة السداد: 15 يومًا', 'subtitle') }),
    r(5, {}),
    r(5, { 0: c('#', 'header'), 1: c('الصنف', 'header'), 2: c('الكمية', 'header'), 3: c('سعر الوحدة', 'header'), 4: c('الإجمالي', 'header') }),
    ...invoiceRows.map(([num, item, qty, price], i) => {
      const row = i + 11;
      return r(5, {
        0: c(num, alt('int', i)), 1: c(item, alt('cell', i)), 2: c(qty, alt('int', i)),
        3: c(price, alt('money', i)), 4: c(`=C${row}*D${row}`, alt('money', i)),
      });
    }),
    r(5, { 0: c('المجموع الفرعي', 'totalLabel'), 4: c('=SUM(E11:E14)', 'totalNum') }),
    r(5, { 0: c('ضريبة القيمة المضافة (15%)', 'totalLabel'), 4: c('=SUM(E11:E14)*0.15', 'totalNum') }),
    r(5, { 0: c('الإجمالي المستحق', 'grandLabel'), 4: c('=SUM(E11:E14)*1.15', 'grandNum') }),
    r(5, {}),
    r(5, { 0: c('شكرًا لتعاملكم معنا. يُرجى إرسال إشعار التحويل إلى billing@ofoq.example.', 'note') }),
    r(5, { 0: c('الشروط: يُستحق المبلغ خلال 15 يومًا من تاريخ الفاتورة.', 'note') }),
  ],
  merges: [
    { r: 0, c: 0, rs: 1, cs: 3 }, { r: 1, c: 0, rs: 1, cs: 3 }, { r: 2, c: 0, rs: 1, cs: 3 },
    { r: 4, c: 0, rs: 1, cs: 3 }, { r: 4, c: 3, rs: 1, cs: 2 },
    { r: 5, c: 0, rs: 1, cs: 3 }, { r: 5, c: 3, rs: 1, cs: 2 },
    { r: 6, c: 0, rs: 1, cs: 3 }, { r: 6, c: 3, rs: 1, cs: 2 },
    { r: 7, c: 0, rs: 1, cs: 3 }, { r: 7, c: 3, rs: 1, cs: 2 },
    { r: 14, c: 0, rs: 1, cs: 4 }, { r: 15, c: 0, rs: 1, cs: 4 }, { r: 16, c: 0, rs: 1, cs: 4 },
    { r: 18, c: 0, rs: 1, cs: 5 }, { r: 19, c: 0, rs: 1, cs: 5 },
  ],
};

const expenseSheet: ExcelSheet = {
  name: 'المصروفات', columns: [14, 30, 18, 16, 16], freezeRows: 6,
  rowHeights: { 0: 32, 2: 20, 3: 30, 5: 24 },
  rows: [
    r(5, { 0: c('تتبع المصروفات', 'title'), 3: c('ديسمبر 2026', 'subtitle') }),
    r(5, {}),
    r(5, { 0: c('إجمالي المصروفات', 'kpiLabel'), 2: c('عدد العمليات', 'kpiLabel'), 3: c('متوسط العملية', 'kpiLabel') }),
    r(5, { 0: c('=SUM(E7:E14)', 'kpiMoney'), 2: c('=COUNT(E7:E14)', 'kpiInt'), 3: c('=IF(COUNT(E7:E14)=0,0,AVERAGE(E7:E14))', 'kpiMoney') }),
    r(5, {}),
    r(5, { 0: c('التاريخ', 'header'), 1: c('الوصف', 'header'), 2: c('التصنيف', 'header'), 3: c('طريقة الدفع', 'header'), 4: c('المبلغ', 'header') }),
    ...expenseRows.map(([date, desc, category, method, amount], i) => r(5, {
      0: c(date, alt('cell', i)), 1: c(desc, alt('cell', i)), 2: c(category, alt('cell', i)),
      3: c(method, alt('cell', i)), 4: c(amount, alt('money', i)),
    })),
    r(5, { 0: c('الإجمالي', 'totalLabel'), 4: c('=SUM(E7:E14)', 'totalNum') }),
    r(5, {}),
    r(5, { 0: c('سجّل كل عملية بتاريخها وتصنيفها؛ تتحدث المؤشرات تلقائيًا. استخدم زر «إضافة صف» لإضافة عملية جديدة.', 'note') }),
  ],
  merges: [
    { r: 0, c: 0, rs: 1, cs: 3 }, { r: 0, c: 3, rs: 1, cs: 2 },
    { r: 2, c: 0, rs: 1, cs: 2 }, { r: 2, c: 3, rs: 1, cs: 2 },
    { r: 3, c: 0, rs: 1, cs: 2 }, { r: 3, c: 3, rs: 1, cs: 2 },
    { r: 14, c: 0, rs: 1, cs: 4 }, { r: 16, c: 0, rs: 1, cs: 5 },
  ],
};

const planSheet: ExcelSheet = {
  name: 'خطة المشروع', columns: [30, 18, 14, 14, 12, 12, 14], freezeRows: 3,
  rowHeights: { 0: 32, 2: 26, 11: 24 },
  rows: [
    r(7, { 0: c('خطة المشروع', 'title'), 4: c('إطلاق المنصة الرقمية | يناير — مارس 2027', 'subtitle') }),
    r(7, {}),
    r(7, { 0: c('المهمة', 'header'), 1: c('المسؤول', 'header'), 2: c('تاريخ البداية', 'header'), 3: c('تاريخ النهاية', 'header'), 4: c('المدة (يوم)', 'header'), 5: c('الإنجاز', 'header'), 6: c('الحالة', 'header') }),
    ...planRows.map(([task, owner, start, end, days, done, status, badge], i) => r(7, {
      0: c(task, alt('cell', i)), 1: c(owner, alt('cell', i)), 2: c(start, alt('cell', i)), 3: c(end, alt('cell', i)),
      4: c(days, alt('int', i)), 5: c(done, alt('percent', i)), 6: c(status, badge),
    })),
    r(7, {}),
    r(7, { 0: c('متوسط نسبة الإنجاز', 'totalLabel'), 5: c('=IF(COUNT(F4:F10)=0,0,AVERAGE(F4:F10))', 'totalPct'), 6: c(undefined, 'totalLabel') }),
    r(7, { 0: c('حدّث نسبة الإنجاز والحالة أسبوعيًا لمتابعة تقدم الفريق. استخدم زر «إضافة صف» لإضافة مهمة جديدة.', 'note') }),
  ],
  merges: [
    { r: 0, c: 0, rs: 1, cs: 4 }, { r: 0, c: 4, rs: 1, cs: 3 },
    { r: 11, c: 0, rs: 1, cs: 5 }, { r: 12, c: 0, rs: 1, cs: 7 },
  ],
};

const dashboardSheet: ExcelSheet = {
  name: 'لوحة المؤشرات', columns: [22, 18, 18, 18, 14, 14], freezeRows: 6,
  rowHeights: { 0: 32, 2: 20, 3: 30, 5: 24 },
  rows: [
    r(6, { 0: c('لوحة مؤشرات الأداء', 'title'), 3: c('السنة المالية 2026', 'subtitle') }),
    r(6, {}),
    r(6, { 0: c('إجمالي المبيعات', 'kpiLabel'), 2: c('إجمالي الأرباح', 'kpiLabel'), 3: c('متوسط الهامش', 'kpiLabel'), 5: c('العملاء الجدد', 'kpiLabel') }),
    r(6, { 0: c('=SUM(B7:B12)', 'kpiMoney'), 2: c('=SUM(D7:D12)', 'kpiMoney'), 3: c('=IF(SUM(B7:B12)=0,0,SUM(D7:D12)/SUM(B7:B12))', 'kpiPercent'), 5: c('=SUM(F7:F12)', 'kpiInt') }),
    r(6, {}),
    r(6, { 0: c('الشهر', 'header'), 1: c('المبيعات', 'header'), 2: c('المصروفات', 'header'), 3: c('الربح', 'header'), 4: c('الهامش', 'header'), 5: c('العملاء الجدد', 'header') }),
    ...dashRows.map(([month, sales, expenses, customers], i) => {
      const row = i + 7;
      return r(6, {
        0: c(month, alt('cell', i)), 1: c(sales, alt('money', i)), 2: c(expenses, alt('money', i)),
        3: c(`=B${row}-C${row}`, alt('money', i)), 4: c(`=IF(B${row}=0,0,D${row}/B${row})`, alt('percent', i)),
        5: c(customers, alt('int', i)),
      });
    }),
    r(6, {
      0: c('الإجمالي', 'totalLabel'), 1: c('=SUM(B7:B12)', 'totalNum'), 2: c('=SUM(C7:C12)', 'totalNum'), 3: c('=SUM(D7:D12)', 'totalNum'),
      4: c('=IF(SUM(B7:B12)=0,0,SUM(D7:D12)/SUM(B7:B12))', 'totalPct'), 5: c('=SUM(F7:F12)', 'totalInt'),
    }),
    r(6, {}),
    r(6, { 0: c('قراءة سريعة', 'section') }),
    r(6, { 0: c('ارتفعت المبيعات بنسبة 48% خلال النصف الأول، وتحسّن الهامش من 38% في يناير إلى 44% في يونيو.', 'note') }),
  ],
  merges: [
    { r: 0, c: 0, rs: 1, cs: 3 }, { r: 0, c: 3, rs: 1, cs: 3 },
    { r: 2, c: 0, rs: 1, cs: 2 }, { r: 2, c: 3, rs: 1, cs: 2 },
    { r: 3, c: 0, rs: 1, cs: 2 }, { r: 3, c: 3, rs: 1, cs: 2 },
    { r: 14, c: 0, rs: 1, cs: 6 }, { r: 15, c: 0, rs: 1, cs: 6 },
  ],
};

const nightOpsRows: [string, number, number, number, string, ExcelStyleName][] = [
  ['فريق الطلبات', 42, 2, 38, 'ممتاز', 'badgeGood'],
  ['فريق الدعم', 31, 4, 52, 'قيد المتابعة', 'badgeInfo'],
  ['فريق المستودع', 28, 6, 64, 'يحتاج دعم', 'badgeWarn'],
  ['فريق التوصيل', 36, 3, 45, 'مستقر', 'badgeGood'],
  ['فريق الجودة', 18, 1, 41, 'ممتاز', 'badgeGood'],
  ['فريق الطوارئ', 12, 5, 57, 'يحتاج دعم', 'badgeWarn'],
];

const nightOpsSheet: ExcelSheet = {
  name: 'عمليات الليل', columns: [3, 22, 16, 16, 16, 16], freezeRows: 7,
  rowHeights: { 0: 36, 2: 20, 3: 32, 4: 10, 5: 24, 6: 24, 13: 24 },
  rows: [
    r(6, { 1: c('عمليات الليل', 'title'), 4: c('لوحة تشغيل الوردية — ديسمبر 2026', 'subtitle') }),
    r(6, {}),
    r(6, { 1: c('المهام المكتملة', 'kpiLabel'), 2: c('المهام المتأخرة', 'kpiLabel'), 3: c('متوسط الاستجابة', 'kpiLabel'), 4: c('نسبة الالتزام', 'kpiLabel'), 5: c('عدد الفرق', 'kpiLabel') }),
    r(6, {
      1: c('=SUM(C8:C13)', 'kpiInt'), 2: c('=SUM(D8:D13)', 'kpiInt'),
      3: c('=IF(COUNT(E8:E13)=0,0,ROUND(AVERAGE(E8:E13),0))', 'kpiInt'),
      4: c('=IF(SUM(C8:C13)=0,0,(SUM(C8:C13)-SUM(D8:D13))/SUM(C8:C13))', 'kpiPercent'),
      5: c('=COUNTA(B8:B13)', 'kpiInt'),
    }),
    r(6, {}),
    r(6, { 1: c('سجل الوردية', 'section') }),
    r(6, { 1: c('الفريق', 'header'), 2: c('المهام المكتملة', 'header'), 3: c('المهام المتأخرة', 'header'), 4: c('متوسط الاستجابة (ث)', 'header'), 5: c('الحالة', 'header') }),
    ...nightOpsRows.map(([team, done, late, response, status, badge], i) => r(6, {
      1: c(team, alt('cell', i)), 2: c(done, alt('int', i)), 3: c(late, alt('int', i)),
      4: c(response, alt('int', i)), 5: c(status, badge),
    })),
    r(6, {
      1: c('الإجمالي', 'totalLabel'), 2: c('=SUM(C8:C13)', 'totalInt'), 3: c('=SUM(D8:D13)', 'totalInt'),
      4: c('=IF(COUNT(E8:E13)=0,0,AVERAGE(E8:E13))', 'totalInt'), 5: c(undefined, 'totalLabel'),
    }),
    r(6, {}),
    r(6, { 1: c('تُحدَّث الأرقام كل ساعة من مركز العمليات. أضف فريقًا جديدًا بزر «إضافة صف» وستُحسب الإجماليات تلقائيًا.', 'note') }),
  ],
  merges: [
    { r: 0, c: 1, rs: 1, cs: 3 }, { r: 0, c: 4, rs: 1, cs: 2 },
    { r: 5, c: 1, rs: 1, cs: 5 }, { r: 15, c: 1, rs: 1, cs: 5 },
  ],
};

const ledgerRows: [string, string, string, number, number][] = [
  ['2026-12-01', 'OP-1001', 'رصيد افتتاحي', 12000, 0],
  ['2026-12-03', 'OP-1002', 'تحصيل فاتورة العميل النور', 6500, 0],
  ['2026-12-05', 'OP-1003', 'سداد إيجار المكتب', 0, 4500],
  ['2026-12-08', 'OP-1004', 'شراء مستلزمات تشغيل', 0, 275],
  ['2026-12-12', 'OP-1005', 'تحصيل فاتورة شركة المدار', 9200, 0],
  ['2026-12-16', 'OP-1006', 'سداد اشتراك البرامج', 0, 620],
  ['2026-12-20', 'OP-1007', 'مصروفات ضيافة', 0, 180],
];

const ledgerSheet: ExcelSheet = {
  name: 'دفتر الحسابات', columns: [15, 12, 32, 16, 16, 18], freezeRows: 4,
  rowHeights: { 0: 32, 2: 8, 3: 24, 11: 24, 13: 22 },
  rows: [
    r(6, { 0: c('دفتر الحسابات', 'title'), 3: c('الصندوق العام — ديسمبر 2026', 'subtitle') }),
    r(6, { 0: c('العملة: ريال سعودي', 'subtitle'), 3: c('طريقة القيد: نقدي', 'subtitle') }),
    r(6, {}),
    r(6, { 0: c('التاريخ', 'header'), 1: c('المرجع', 'header'), 2: c('البيان', 'header'), 3: c('مدين', 'header'), 4: c('دائن', 'header'), 5: c('الرصيد', 'header') }),
    ...ledgerRows.map(([date, ref, label, debit, credit], i) => {
      const row = i + 5;
      const balance = i === 0 ? `=D${row}-E${row}` : `=F${row - 1}+D${row}-E${row}`;
      return r(6, {
        0: c(date, alt('cell', i)), 1: c(ref, alt('cell', i)), 2: c(label, alt('cell', i)),
        3: c(debit, alt('money', i)), 4: c(credit, alt('money', i)), 5: c(balance, alt('money', i)),
      });
    }),
    r(6, {
      0: c('الإجمالي', 'totalLabel'), 3: c('=SUM(D5:D11)', 'totalNum'), 4: c('=SUM(E5:E11)', 'totalNum'),
      5: c('=D12-E12', 'totalNum'),
    }),
    r(6, {}),
    r(6, { 0: c('يُسجَّل كل قيد بتاريخه ومرجعه. أضف قيدًا جديدًا بزر «إضافة صف» وسيُحسب الرصيد التراكمي والإجماليات تلقائيًا.', 'note') }),
  ],
  merges: [
    { r: 0, c: 0, rs: 1, cs: 2 }, { r: 0, c: 3, rs: 1, cs: 3 },
    { r: 1, c: 0, rs: 1, cs: 2 }, { r: 1, c: 3, rs: 1, cs: 3 },
    { r: 11, c: 0, rs: 1, cs: 2 }, { r: 13, c: 0, rs: 1, cs: 6 },
  ],
};

const bentoRows: [string, string, string, number, string, ExcelStyleName][] = [
  ['اعتماد الهوية البصرية', 'سارة أحمد', '2027-01-10', 1, 'مكتمل', 'badgeGood'],
  ['تطوير واجهة المتجر', 'أحمد محمود', '2027-02-05', 0.75, 'قيد التنفيذ', 'badgeWarn'],
  ['ربط بوابة الدفع', 'خالد حسن', '2027-02-12', 0.5, 'قيد التنفيذ', 'badgeWarn'],
  ['إعداد محتوى الإطلاق', 'منى خالد', '2027-02-20', 0.3, 'قيد التنفيذ', 'badgeWarn'],
  ['اختبار الإطلاق التجريبي', 'هدى علي', '2027-03-01', 0, 'مخطط', 'badgeInfo'],
];

const bentoSheet: ExcelSheet = {
  name: 'مخطط الإطلاق', columns: [3, 28, 14, 14, 10, 14], freezeRows: 7,
  rowHeights: { 0: 38, 1: 8, 2: 22, 3: 34, 4: 10, 5: 26, 6: 24, 12: 26, 13: 6 },
  rows: [
    r(6, { 1: c('خطة إطلاق المنتج', 'title'), 4: c('الربع الأول 2027', 'subtitle') }),
    r(6, {}),
    r(6, { 1: c('الميزانية المعتمدة', 'kpiLabel'), 3: c('نسبة الجاهزية', 'kpiLabel'), 5: c('عدد المهام', 'kpiLabel') }),
    r(6, {
      1: c(85000, 'kpiMoney'),
      3: c('=IF(COUNT(E8:E12)=0,0,AVERAGE(E8:E12))', 'kpiPercent'),
      5: c('=COUNTA(B8:B12)', 'kpiInt'),
    }),
    r(6, {}),
    r(6, { 1: c('المهام الرئيسية', 'section') }),
    r(6, { 1: c('المهمة', 'header'), 2: c('المسؤول', 'header'), 3: c('الموعد', 'header'), 4: c('الإنجاز', 'header'), 5: c('الحالة', 'header') }),
    ...bentoRows.map(([task, owner, due, progress, status, badge], i) => r(6, {
      1: c(task, alt('cell', i)), 2: c(owner, alt('cell', i)), 3: c(due, alt('cell', i)),
      4: c(progress, alt('percent', i)), 5: c(status, badge),
    })),
    r(6, {
      1: c('متوسط الإنجاز', 'totalLabel'),
      4: c('=IF(COUNT(E8:E12)=0,0,AVERAGE(E8:E12))', 'totalPct'), 5: c(undefined, 'totalLabel'),
    }),
    r(6, {}),
    r(6, { 1: c('تُحدَّث بطاقات المؤشرات تلقائيًا عند تعديل الإنجاز. أضف مهمة جديدة بزر «إضافة صف» وستنضم إلى المتوسط.', 'note') }),
  ],
  merges: [
    { r: 0, c: 1, rs: 1, cs: 3 }, { r: 0, c: 4, rs: 1, cs: 2 },
    { r: 2, c: 1, rs: 1, cs: 2 }, { r: 2, c: 3, rs: 1, cs: 2 },
    { r: 3, c: 1, rs: 1, cs: 2 }, { r: 3, c: 3, rs: 1, cs: 2 },
    { r: 5, c: 1, rs: 1, cs: 5 }, { r: 12, c: 1, rs: 1, cs: 3 }, { r: 14, c: 1, rs: 1, cs: 5 },
  ],
};

const originalExcelTemplates: ExcelTemplate[] = [
  {
    id: 'budget', label: 'Monthly Budget', description: 'Monthly budget with planned, actual and automatic differences',
    accent: '#0f766e', secondary: '#99f6e4', ink: '#134e4a', font: 'sans', sheets: [budgetSheet],
  },
  {
    id: 'invoice', label: 'Invoice', description: 'Sales invoice with items, tax and automatic totals',
    accent: '#4338ca', secondary: '#c7d2fe', ink: '#1e1b4b', font: 'sans', sheets: [invoiceSheet],
  },
  {
    id: 'expenses', label: 'Expense Tracker', description: 'Expense tracker with live totals and summary cards',
    accent: '#15803d', secondary: '#bbf7d0', ink: '#14532d', font: 'sans', sheets: [expenseSheet],
  },
  {
    id: 'plan', label: 'Project Plan', description: 'Project plan with tasks, dates, progress and colored status',
    accent: '#c2410c', secondary: '#fed7aa', ink: '#431407', font: 'sans', sheets: [planSheet],
  },
  {
    id: 'dashboard', label: 'KPI Dashboard', description: 'KPI dashboard with monthly sales, profit and margins',
    accent: '#6d28d9', secondary: '#ddd6fe', ink: '#2e1065', font: 'sans', sheets: [dashboardSheet],
  },
  {
    id: 'nightops', label: 'Night Ops Dashboard', description: 'Dark operations board with neon highlights and live shift totals',
    accent: '#a3e635', secondary: '#22d3ee', ink: '#e6edf3', font: 'sans', skin: 'neon', paper: '#0b0f14', sheets: [nightOpsSheet],
  },
  {
    id: 'ledger', label: 'Sales Ledger', description: 'Accounting ledger paper with a running balance column',
    accent: '#1f513f', secondary: '#c9b98a', ink: '#1f2a24', font: 'serif', skin: 'ledger', paper: '#f7f4ec', sheets: [ledgerSheet],
  },
  {
    id: 'bento', label: 'Launch Planner', description: 'Bento-block planner with big color cards and bold section bars',
    accent: '#4f46e5', secondary: '#fde047', ink: '#111827', font: 'sans', skin: 'bold', paper: '#ffffff', sheets: [bentoSheet],
  },
];

export const excelTemplates: ExcelTemplate[] = [...originalExcelTemplates, ...packExcelTemplates()];

export const excelDesigns: ExcelDesign[] = [
  ...excelTemplates,
  { id: 'clean', label: 'Clean Sheet', description: 'Simple, calm design for general sheets', accent: '#2563eb', secondary: '#bfdbfe', ink: '#1e293b', font: 'sans' },
  {
    id: 'editorial-sheet', label: 'Editorial Sheet', description: 'Cream paper with serif titles, hairline rules and ink totals',
    accent: '#9f1239', secondary: '#e7d8c9', ink: '#241c17', font: 'serif', skin: 'editorial', paper: '#fbf7ef',
  },
  {
    id: 'ledger-paper', label: 'Ledger Paper', description: 'Accounting paper with shaded headers and double-rule totals',
    accent: '#1f513f', secondary: '#c9b98a', ink: '#1f2a24', font: 'serif', skin: 'ledger', paper: '#f7f4ec',
  },
  {
    id: 'bold-blocks', label: 'Bold Blocks', description: 'Heavy color blocks, dark totals and high-contrast cards',
    accent: '#4f46e5', secondary: '#fde047', ink: '#111827', font: 'sans', skin: 'bold', paper: '#ffffff',
  },
  {
    id: 'neon-night', label: 'Neon Night', description: 'Dark sheet with neon accents and glowing panels',
    accent: '#a3e635', secondary: '#22d3ee', ink: '#e6edf3', font: 'sans', skin: 'neon', paper: '#0b0f14',
  },
];

export function excelTemplate(id?: string): ExcelTemplate {
  return excelTemplates.find(item => item.id === id) || excelTemplates[0];
}

export function excelDesign(id?: string): ExcelDesign {
  return excelDesigns.find(item => item.id === id) || excelDesigns[0];
}

export function excelFromTemplate(id?: string, language: string = 'ar'): ExcelWorkbook {
  const tpl = excelTemplate(id);
  const pack = packIdentity(id);
  if (pack) return { themeId: tpl.id, sheets: [packSheet(pack, language)] };
  return { themeId: tpl.id, sheets: cloneSheets(tpl.sheets) };
}

export function blankWorkbook(title: string, language: 'ar' | 'en' = 'ar'): ExcelWorkbook {
  const ar = language === 'ar';
  const sheet: ExcelSheet = {
    name: ar ? 'الجدول' : 'Sheet',
    columns: [30, 16, 18],
    freezeRows: 3,
    rowHeights: { 0: 32, 2: 24 },
    rows: [
      r(3, { 0: c(title, 'title') }),
      r(3, {}),
      r(3, { 0: c(ar ? 'العنصر' : 'Item', 'header'), 1: c(ar ? 'الكمية' : 'Quantity', 'header'), 2: c(ar ? 'السعر' : 'Price', 'header') }),
      ...Array.from({ length: 5 }, (_, i) => r(3, { 0: c(undefined, i % 2 ? 'inputAlt' : 'input'), 1: c(undefined, i % 2 ? 'inputAlt' : 'input'), 2: c(undefined, i % 2 ? 'inputAlt' : 'input') })),
      r(3, { 0: c(ar ? 'الإجمالي' : 'Total', 'totalLabel'), 1: c('=SUM(B4:B8)', 'totalInt'), 2: c('=SUM(C4:C8)', 'totalNum') }),
      r(3, { 0: c(ar ? 'أضف صفوفًا جديدة من المحرر، وعدّل الخلايا مباشرة أو من شريط الصيغة.' : 'Add rows from the editor, and edit cells directly or from the formula bar.', 'note') }),
    ],
    merges: [{ r: 0, c: 0, rs: 1, cs: 3 }, { r: 9, c: 0, rs: 1, cs: 3 }],
  };
  return { themeId: 'clean', sheets: [sheet] };
}
