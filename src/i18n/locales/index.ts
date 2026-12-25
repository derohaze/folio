import type { Locale } from '../types';
import en from './en';
import ar from './ar';

/** Registry of every UI language. Add a new import + entry here to ship a language. */
export const locales: Locale[] = [
  { code: 'en', name: 'English', dir: 'ltr', messages: en },
  { code: 'ar', name: 'العربية', dir: 'rtl', messages: ar },
];

export const fallbackLocale = locales[0];
export const findLocale = (code: string | null | undefined) =>
  locales.find(locale => locale.code === code) || fallbackLocale;
