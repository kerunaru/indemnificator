import { useState } from 'react';
import { useI18n } from '../i18n/i18n-context';
import { todayIso } from '../lib/format';
import { useSeveranceCalculation } from '../lib/useSeveranceCalculation';
import { SeveranceForm, type FormState } from './SeveranceForm';
import { ResultPanel } from './ResultPanel';

const initialState: FormState = {
  startDate: '',
  endDate: todayIso(), // default termination date to today
  salaryMode: 'annual',
  annualSalary: '',
  monthlySalary: '',
  paymentsPerYear: 14,
  // No bonuses by default; the user adds them on demand.
  bonuses: [],
  terminationType: 'improcedente',
  // Blank overrides → the statutory days-per-year rates are used by default.
  daysPerYear: {
    unfairPreReform: '',
    unfairPostReform: '',
    objective: '',
    collective: '',
    temporaryEnd: '',
  },
  // Blank overrides → the statutory accumulated-days caps are used by default.
  dayCap: {
    unfairCombined: '',
    unfairAbsolute: '',
    objective: '',
    collective: '',
  },
};

/**
 * Stateful container: owns the form state (single source of truth) and derives the
 * calculation from it. Presentational children (`SeveranceForm`, `ResultPanel`)
 * receive plain props so they stay easy to test and reason about.
 */
export function Calculator() {
  const { t } = useI18n();
  const [state, setState] = useState<FormState>(initialState);
  const { errors, derivedAnnualSalary, bonusAverage, effectiveAnnualSalary, result, tax } =
    useSeveranceCalculation(state, t);

  const handleChange = (patch: Partial<FormState>) =>
    setState((prev) => ({ ...prev, ...patch }));

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
      <section className="rounded-2xl border border-ink-200 bg-white p-5 shadow-sm sm:p-6">
        <SeveranceForm
          state={state}
          errors={errors}
          derivedAnnualSalary={derivedAnnualSalary}
          bonusAverage={bonusAverage}
          effectiveAnnualSalary={effectiveAnnualSalary}
          onChange={handleChange}
        />
      </section>

      <section aria-label={t.resultTitle} className="lg:sticky lg:top-6 lg:self-start">
        <ResultPanel result={result} tax={tax} />
      </section>
    </div>
  );
}
