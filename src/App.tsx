import { I18nProvider } from './i18n/I18nContext';
import { useI18n } from './i18n/i18n-context';
import { LanguageToggle } from './components/LanguageToggle';
import { Calculator } from './components/Calculator';
import { Disclaimer } from './components/Disclaimer';

function AppShell() {
  const { t } = useI18n();

  return (
    <div className="min-h-svh bg-ink-50 text-ink-800">
      <header className="border-b border-ink-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white"
            >
              <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current">
                <path d="M11.25 3a.75.75 0 0 1 1.5 0v.756a8.25 8.25 0 0 1 6.494 6.494H21a.75.75 0 0 1 0 1.5h-1.756a8.25 8.25 0 0 1-6.494 6.494V21a.75.75 0 0 1-1.5 0v-1.756A8.25 8.25 0 0 1 4.756 12.75H3a.75.75 0 0 1 0-1.5h1.756A8.25 8.25 0 0 1 11.25 4.756V3ZM12 6.75a5.25 5.25 0 1 0 0 10.5 5.25 5.25 0 0 0 0-10.5ZM12 9a.75.75 0 0 1 .75.75v1.5h1.5a.75.75 0 0 1 0 1.5h-1.5v1.5a.75.75 0 0 1-1.5 0v-1.5h-1.5a.75.75 0 0 1 0-1.5h1.5v-1.5A.75.75 0 0 1 12 9Z" />
              </svg>
            </span>
            <div>
              <h1 className="text-lg font-bold leading-tight text-ink-900 sm:text-xl">
                {t.appTitle}
              </h1>
              <p className="text-xs text-ink-500 sm:text-sm">{t.appSubtitle}</p>
            </div>
          </div>
          <LanguageToggle />
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <Disclaimer />
        <Calculator />
      </main>

      <footer className="mx-auto max-w-5xl px-4 pb-8 sm:px-6">
        <p className="text-center text-xs text-ink-400">{t.footerNote}</p>
      </footer>
    </div>
  );
}

function App() {
  return (
    <I18nProvider>
      <AppShell />
    </I18nProvider>
  );
}

export default App;
