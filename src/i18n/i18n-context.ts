import { createContext, use } from 'react';
import type { Locale, Translation } from './translations';

export interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: Translation;
}

export const I18nContext = createContext<I18nContextValue | null>(null);

/** Access the current locale, setter, and translation dictionary. */
export function useI18n(): I18nContextValue {
  const ctx = use(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return ctx;
}
