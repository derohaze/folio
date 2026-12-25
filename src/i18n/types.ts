export type Messages = Record<string, string>;

/** One UI language. To add a language: create `locales/<code>.ts` and register it in `locales/index.ts`. */
export type Locale = {
  code: string;
  /** Native name shown in the language picker, e.g. "العربية". */
  name: string;
  dir: 'ltr' | 'rtl';
  messages: Messages;
};
