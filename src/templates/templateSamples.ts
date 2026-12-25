import { defaultCover, type DocumentProject, type TemplateId } from './report';
import { packIdentity, packPdfContent } from './packTemplates';

// Fictional content used only in the bundled template previews.
const content = `<h1>تقرير الأداء الشهري</h1>
<p>يعرض هذا التقرير نتائج المنصة الرقمية خلال شهر نوفمبر، مع أبرز مؤشرات الاستخدام وفرص التحسين.</p>
<h2>ملخص الأداء</h2>
<p>شهدت المنصة نموًا في الاستخدام خلال الفترة، بالتزامن مع تحديث صفحات الخدمات وتحسين تجربة البحث. بلغت نسبة إكمال الطلبات <strong>٧٨٪</strong>، مقارنة بنسبة ٧١٪ في الشهر السابق.</p>
<h2>مؤشرات الزيارات</h2>
<p>سجلت المنصة ١٢٬٤٠٠ زيارة خلال الفترة، بزيادة قدرها ١٢٪ مقارنة بالشهر السابق.</p>
<table><tbody><tr><th>المؤشر</th><th>الشهر السابق</th><th>الشهر الحالي</th></tr>
<tr><td>إجمالي الزيارات</td><td>١١٬٠٧٠</td><td>١٢٬٤٠٠</td></tr>
<tr><td>المستخدمون النشطون</td><td>٧٬٤٥٠</td><td>٨٬٢٠٠</td></tr>
<tr><td>طلبات التواصل</td><td>٢٨٥</td><td>٣١٠</td></tr>
<tr><td>متوسط مدة الزيارة</td><td>دقيقتان</td><td>دقيقتان و٢٠ ثانية</td></tr></tbody></table>
<h3>قراءة المؤشرات</h3>
<p>جاءت الزيادة من صفحات الخدمات وصفحة البحث. وتشير النتائج إلى أن <em>تحسين سرعة التحميل</em> ساعد في تقليل مغادرة الزوار للصفحات.</p>
<h2>الأعمال المنجزة</h2>
<ul><li>تحسين سرعة صفحات المنصة وتحديث الصور.</li><li>تحديث تجربة البحث عن الخدمات وإضافة مرشحات جديدة.</li><li>مراجعة تقارير الاستخدام الأسبوعية مع فريق الدعم.</li></ul>
<h3>تفاصيل التحديث</h3>
<p>تمت مراجعة مسارات الاستخدام الأكثر شيوعًا وإعادة تنظيم عناصر الصفحة الرئيسية. اختبر الفريق التحديثات على الشاشات المكتبية والهواتف، ثم سجل الملاحظات في سجل المتابعة.</p>
<h1>خطة الشهر القادم</h1>
<p>تركز الخطة على متابعة أثر التحديثات وتحسين جودة الطلبات الواردة. تتوزع الأعمال على مراحل قصيرة يمكن مراجعتها في نهاية كل أسبوع.</p>
<h2>الأولويات</h2>
<ol><li>مراجعة نتائج البحث وتحديث تصنيف الخدمات.</li><li>متابعة مؤشرات الاستجابة لطلبات التواصل.</li><li>إعداد ملخص أسبوعي لفريق التشغيل.</li></ol>
<h2>جدول المتابعة</h2>
<table><tbody><tr><th>المهمة</th><th>الموعد</th><th>الحالة</th></tr>
<tr><td>مراجعة البحث</td><td>الأسبوع الأول</td><td>مخطط</td></tr>
<tr><td>تحديث لوحة المؤشرات</td><td>الأسبوع الثاني</td><td>قيد التنفيذ</td></tr>
<tr><td>تقييم النتائج</td><td>الأسبوع الرابع</td><td>مخطط</td></tr></tbody></table>
<h3>المراجعة النهائية</h3>
<p>تُراجع النتائج في نهاية الشهر وتُقارن بالمؤشرات المستهدفة. تُسجل القرارات في التقرير التالي مع توضيح المسؤول عن كل خطوة.</p>`;

const plainContinuation = `<h1>ملاحظات المتابعة</h1>
<p>تُجمع ملاحظات فريق التشغيل بعد كل تحديث. يوضح هذا القسم طريقة متابعة الطلبات والنتائج التي تحتاج إلى مراجعة خلال الفترة القادمة.</p>
<h2>مسؤوليات الفريق</h2>
<p>يتابع فريق المحتوى تحديث وصف الخدمات، ويتولى فريق التشغيل مراجعة الطلبات الجديدة. تُشارك النتائج في اجتماع أسبوعي لتحديد الأولويات.</p>
<ul><li><strong>فريق المحتوى</strong> يراجع النصوص والبيانات.</li><li><strong>فريق التشغيل</strong> يتابع الطلبات المفتوحة.</li><li><strong>فريق التحليل</strong> يحدث مؤشرات الأداء.</li></ul>
<h2>ملخص المواعيد</h2>
<table><tbody><tr><th>المراجعة</th><th>الموعد</th><th>المسؤول</th></tr>
<tr><td>تحديث المحتوى</td><td>١٥ ديسمبر</td><td>فريق المحتوى</td></tr>
<tr><td>مراجعة الطلبات</td><td>٢٠ ديسمبر</td><td>فريق التشغيل</td></tr></tbody></table>
<h3>ملاحظة ختامية</h3><p>تُحدّث المواعيد عند اعتماد الخطة، وتُضاف النتائج إلى سجل المتابعة المشترك.</p>`;

const sampleCovers: Partial<Record<TemplateId, { title: string; brand: string; website: string; subtitle: string }>> = {
  editorial: { title: 'التحول الرقمي في التجارة', brand: 'مجلة الأفق', website: 'ofoq.example', subtitle: 'كيف تعيد المنصات الحديثة تشكيل تجربة العميل؟' },
  poster: { title: 'منصة نور', brand: 'عرض مشروع', website: 'noor.example', subtitle: 'تجربة واحدة لكل خدمات التجارة الرقمية' },
  swiss: { title: 'تقرير الحقائق السنوي', brand: 'مؤسسة المدار', website: 'madar.example', subtitle: 'ملخص الأداء والموارد — 2026' },
};

export function templateSample(id: TemplateId, language: string = 'ar'): DocumentProject {
  const pack = packIdentity(id);
  if (pack) {
    const ar = language === 'ar';
    const title = ar ? pack.titleAr : pack.titleEn;
    return {
      id: 'sample-' + id, title, updatedAt: 0, template: id,
      content: packPdfContent(pack, language),
      cover: { title, brand: ar ? 'شركة الأفق للتقنية' : 'Ofoq Tech', website: 'example.com',
        subtitle: ar ? 'نموذج جاهز للتعديل بالكامل' : 'Fully editable sample template', logo: null },
    };
  }
  return {
    id: 'sample-' + id, title: 'تقرير الأداء الشهري', updatedAt: 0, template: id,
    content: content + (id === 'plain' ? plainContinuation : ''),
    cover: { ...defaultCover, ...(sampleCovers[id] || {}), logo: null },
  };
}
