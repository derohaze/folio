export type TextDirection = 'rtl' | 'ltr';

export function textDirection(text: string, fallback: TextDirection): TextDirection {
  const firstLetter = text.match(/\p{L}/u)?.[0];
  if (!firstLetter) return fallback;
  return /[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(firstLetter) ? 'rtl' : 'ltr';
}
