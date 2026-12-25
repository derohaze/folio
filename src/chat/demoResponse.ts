export function createDemoResponse(message: string, language: string): string {
  const arabic = /[\u0600-\u06ff]/.test(message) || (!/[a-z]/i.test(message) && language.startsWith('ar'));
  const normalized = message.trim().replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
  const calculation = normalized.match(/^(\d{1,8})\s*([+*×÷/−-])\s*(\d{1,8})\s*=?$/);
  if (calculation) {
    const a = Number(calculation[1]), b = Number(calculation[3]), op = calculation[2];
    if ((op === '/' || op === '÷') && b === 0) return arabic ? 'القسمة على صفر غير معرّفة.' : 'Division by zero is undefined.';
    const result = op === '+' ? a + b : op === '-' || op === '−' ? a - b : op === '*' || op === '×' ? a * b : a / b;
    return `${a} ${op} ${b} = ${result}`;
  }
  if (/^(اهلا|أهلا|أهلاً|اهلاً|مرحبا|مرحباً|السلام عليكم|hello|hi|hey)[!!.\s]*$/i.test(message.trim())) {
    return arabic ? 'أهلًا بك! كيف أقدر أساعدك اليوم؟' : 'Hello! What can I help you with today?';
  }
  if (/^\d{1,8}$/.test(normalized)) {
    return arabic
      ? `أرسلت الرقم **${normalized}**.\n\nيمكنك كتابة عملية حسابية مثل \`2 + 2\` لتجربة الرد.`
      : `You entered **${normalized}**.\n\nTry a calculation such as \`2 + 2\`.`;
  }
  return arabic
    ? 'وصلني طلبك. يمكن تنظيم الرد في خطوات واضحة\n\n- تحديد المطلوب والنتيجة المتوقعة.\n- ترتيب الخطوات ومراجعة النتيجة.\n\nهذا رد تجريبي محلي لاختبار التنسيق والبث.'
    : 'Here is an example of a structured response\n\n- Identify the goal and expected result.\n- Organize the steps and review the result.\n\nThis local demo tests formatting and streaming.';
}
