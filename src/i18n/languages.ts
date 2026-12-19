/** The four languages FACODI supports, both for the interface and for catalogue content. */
export const LANGUAGE_CODES = ['pt', 'en', 'es', 'fr'] as const;
export type Language = typeof LANGUAGE_CODES[number];

/** Endonyms stay untranslated so every reader recognises their own language. */
export const LANGUAGES: readonly { code: Language; label: string }[] = [
  { code: 'pt', label: 'Português' },
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
  { code: 'fr', label: 'Français' },
];

export const isLanguage = (value: unknown): value is Language =>
  typeof value === 'string' && (LANGUAGE_CODES as readonly string[]).includes(value);

export const languageName = (code: string) => LANGUAGES.find(language => language.code === code)?.label ?? code;

/** Maps a BCP 47 tag such as `pt-PT` to a supported language. */
export const resolveLanguage = (tag: string | null | undefined, fallback: Language = 'pt'): Language =>
  LANGUAGE_CODES.find(code => tag?.toLowerCase().startsWith(code)) ?? fallback;
