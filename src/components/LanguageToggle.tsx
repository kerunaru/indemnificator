import { useI18n } from '../i18n/i18n-context';
import type { Locale } from '../i18n/translations';

const OPTIONS: { value: Locale; short: string }[] = [
  { value: 'es', short: 'ES' },
  { value: 'en', short: 'EN' },
];

/**
 * Segmented language switch. Implemented as a radiogroup so it is keyboard
 * operable and announced correctly by screen readers.
 */
export function LanguageToggle() {
  const { locale, setLocale, t } = useI18n();

  return (
    <div
      role="radiogroup"
      aria-label={t.languageLabel}
      className="inline-flex items-center rounded-lg border border-ink-200 bg-white p-0.5 shadow-sm"
    >
      {OPTIONS.map(({ value, short }) => {
        const selected = locale === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setLocale(value)}
            className={[
              'min-w-11 rounded-md px-3 py-1.5 text-sm font-semibold transition-colors',
              selected
                ? 'bg-brand-600 text-white shadow-sm'
                : 'text-ink-600 hover:bg-ink-100',
            ].join(' ')}
          >
            {short}
          </button>
        );
      })}
    </div>
  );
}
