import { useI18n } from '../i18n/i18n-context';

/** Prominent legal disclaimer. Rendered with role="note" so it is announced. */
export function Disclaimer() {
  const { t } = useI18n();
  return (
    <div
      role="note"
      className="rounded-xl border-l-4 border-amber-400 bg-amber-50 p-4"
    >
      <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className="h-5 w-5 flex-shrink-0 fill-amber-500"
        >
          <path
            fillRule="evenodd"
            d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 6a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 6zm0 9a1 1 0 100-2 1 1 0 000 2z"
            clipRule="evenodd"
          />
        </svg>
        {t.disclaimerTitle}
      </p>
      <p className="mt-1.5 text-sm leading-relaxed text-amber-900/90">
        {t.disclaimerBody}
      </p>
    </div>
  );
}
