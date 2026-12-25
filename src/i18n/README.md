# Translations

All UI text lives in this folder. Components call `t('English key')` and never hard-code translated text.

```
src/i18n/
  index.tsx        provider + useI18n hook (language state, direction, localStorage)
  types.ts         Locale / Messages types
  locales/
    index.ts       language registry: code, native name, direction, messages
    en.ts          English (source language: key = English text)
    ar.ts          Arabic
```

## Add a language

1. Copy `locales/en.ts` to `locales/<code>.ts`, for example `locales/fr.ts`.
2. Translate every value. Keep the keys in English, unchanged.
3. Open `locales/index.ts` and add one entry:
   `{ code: 'fr', name: 'Français', dir: 'ltr', messages: fr }`.
4. If the language is right-to-left, set `dir: 'rtl'`. Layout uses logical CSS properties, so no styles must change.
5. Run `python scripts/audit-i18n.py` to find missing or unused keys.
6. Run `bun run build`.

Keys missing from a locale fall back to English automatically. The language picker in Settings reads the registry, so the new language appears there with no other change.
