import i18n, { type BackendModule } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { PREFERENCE_KEYS, readPreference, writePreference } from '@/shared/lib/preferenceStorage';

import translation_en from './locales/en.json';

export const resources = {
  en: {
    translation: translation_en,
  },
};

// English stays eager as the global fallback. Load the selected non-English locale only.
const deferredLocales = {
  pt: () => import('./locales/pt.json'),
  es: () => import('./locales/es.json'),
  fr: () => import('./locales/fr.json'),
};

const localeBackend: BackendModule = {
  type: 'backend',
  init() {},
  read(language, _namespace, callback) {
    const load = deferredLocales[language as keyof typeof deferredLocales];
    if (!load) { callback(null, {}); return; }
    void load().then(module => callback(null, module.default), error => callback(error, null));
  },
};

export const i18nReady = i18n
  .use(localeBackend)
  .use(initReactI18next) // passes i18n down to react-i18next
  .init({
    resources,
    partialBundledLanguages: true,
    supportedLngs: ['pt', 'en', 'es', 'fr'],
    load: 'languageOnly',
    initAsync: false,
    lng: readPreference(PREFERENCE_KEYS.language) || 'pt', // default language
    fallbackLng: 'en', // fallback language if translation is not found

    interpolation: {
      escapeValue: false, // react already safes from xss
    },
  });

export const INTERFACE_LANGUAGES = [
  { code: 'pt', label: 'Português' },
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
  { code: 'fr', label: 'Français' },
] as const;

export function setInterfaceLanguage(code: string) {
  writePreference(PREFERENCE_KEYS.language, code);
  void i18n.changeLanguage(code);
}

export default i18n;