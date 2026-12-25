import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fallbackLocale, findLocale, locales } from './locales';

type I18n = {
  language: string;
  setLanguage: (code: string) => void;
  locales: typeof locales;
  t: (key: string) => string;
  dir: 'rtl' | 'ltr';
};
const STORAGE_KEY = 'folio-language';
const Context = createContext<I18n>({ language: 'ar', setLanguage: () => {}, locales, t: key => key, dir: 'rtl' });

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<string>(() => findLocale(localStorage.getItem(STORAGE_KEY)).code);
  const locale = findLocale(language);
  const dir = locale.dir;
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, language);
    document.documentElement.lang = language;
    document.documentElement.dir = dir;
  }, [language, dir]);
  const t = useCallback((key: string) => locale.messages[key] ?? fallbackLocale.messages[key] ?? key, [locale]);
  const value = useMemo(() => ({ language, setLanguage, locales, t, dir }), [language, t, dir]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export const useI18n = () => useContext(Context);
export type { Locale, Messages } from './types';
