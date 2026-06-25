import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_LOCALE, translations, type Locale } from './translations';
import { I18nContext, type I18nContextValue } from './i18n-context';

const STORAGE_KEY = 'severance.locale';

/** Read the persisted locale, tolerating unavailable/blocked storage. */
function readInitialLocale(): Locale {
  try {
    const stored = window.localStorage?.getItem(STORAGE_KEY);
    return stored === 'es' || stored === 'en' ? stored : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

/** Persist the locale, tolerating unavailable/blocked storage (e.g. private mode). */
function persistLocale(locale: Locale): void {
  try {
    window.localStorage?.setItem(STORAGE_KEY, locale);
  } catch {
    // Ignore: persistence is best-effort.
  }
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(readInitialLocale);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    persistLocale(next);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = next;
    }
  }, []);

  const value = useMemo<I18nContextValue>(
    () => ({ locale, setLocale, t: translations[locale] }),
    [locale, setLocale],
  );

  return <I18nContext value={value}>{children}</I18nContext>;
}
