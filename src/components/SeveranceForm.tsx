import { useI18n } from '../i18n/i18n-context';
import {
  DAYS_PER_YEAR_DEFAULTS,
  DAY_CAP_DEFAULTS,
  type AccrualRegime,
  type DayCap,
  type TerminationType,
} from '../lib/severance';
import { formatEUR, formatNumber } from '../lib/format';

export type SalaryMode = 'annual' | 'monthly';
export type PaymentsPerYear = 12 | 14;

/** Raw days-per-year override inputs, one per regime (empty string = use the law). */
export type DaysPerYearInputs = Record<AccrualRegime, string>;

/** Raw accumulated-days cap override inputs, one per cap (empty string = use the law). */
export type DayCapInputs = Record<DayCap, string>;

export interface FormState {
  startDate: string; // yyyy-mm-dd
  endDate: string; // yyyy-mm-dd
  salaryMode: SalaryMode;
  annualSalary: string; // raw input
  monthlySalary: string; // raw input
  paymentsPerYear: PaymentsPerYear;
  /** Annual bonuses as raw input strings; their average is added to the annual salary. */
  bonuses: string[];
  terminationType: TerminationType;
  /** Per-regime days-per-year overrides as raw strings; blank means "use the law". */
  daysPerYear: DaysPerYearInputs;
  /** Per-cap accumulated-days limit overrides as raw strings; blank means "use the law". */
  dayCap: DayCapInputs;
}

/** Which accrual regimes apply to a given termination type (drives the inputs shown). */
const REGIMES_BY_TYPE: Record<TerminationType, AccrualRegime[]> = {
  improcedente: ['unfairPreReform', 'unfairPostReform'],
  objetivo: ['objective'],
  colectivo: ['collective'],
  disciplinario: [],
  finContrato: ['temporaryEnd'],
};

/** Which accumulated-days caps apply to a given termination type (fin de contrato has none). */
const CAPS_BY_TYPE: Record<TerminationType, DayCap[]> = {
  improcedente: ['unfairCombined', 'unfairAbsolute'],
  objetivo: ['objective'],
  colectivo: ['collective'],
  disciplinario: [],
  finContrato: [],
};

export interface FieldErrors {
  startDate?: string;
  endDate?: string;
  salary?: string;
  /** Per-bonus (by index) validation flags. */
  bonuses?: Record<number, true>;
  /** Per-regime days-per-year override validation flags. */
  daysPerYear?: Partial<Record<AccrualRegime, true>>;
  /** Per-cap accumulated-days override validation flags. */
  dayCap?: Partial<Record<DayCap, true>>;
}

interface SeveranceFormProps {
  state: FormState;
  errors: FieldErrors;
  /** Base annual salary derived from the salary inputs, or null if not yet valid. */
  derivedAnnualSalary: number | null;
  /** Average of the entered annual bonuses (0 when none), added to the annual salary. */
  bonusAverage: number;
  /** Annual salary used in the calculation (base + bonus average), or null if not valid. */
  effectiveAnnualSalary: number | null;
  onChange: (patch: Partial<FormState>) => void;
}

const TERMINATION_OPTIONS: TerminationType[] = [
  'improcedente',
  'objetivo',
  'colectivo',
  'disciplinario',
  'finContrato',
];

const inputClass =
  'block w-full rounded-lg border border-ink-300 bg-white px-3 py-2 text-ink-900 shadow-sm ' +
  'placeholder:text-ink-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-200 ' +
  'aria-[invalid=true]:border-red-500 aria-[invalid=true]:focus:ring-red-200';

const labelClass = 'block text-sm font-medium text-ink-700';

export function SeveranceForm({
  state,
  errors,
  derivedAnnualSalary,
  bonusAverage,
  effectiveAnnualSalary,
  onChange,
}: SeveranceFormProps) {
  const { t } = useI18n();

  const typeLabels: Record<TerminationType, { title: string; desc: string }> = {
    improcedente: { title: t.typeImprocedente, desc: t.typeImprocedenteDesc },
    objetivo: { title: t.typeObjetivo, desc: t.typeObjetivoDesc },
    colectivo: { title: t.typeColectivo, desc: t.typeColectivoDesc },
    disciplinario: { title: t.typeDisciplinario, desc: t.typeDisciplinarioDesc },
    finContrato: { title: t.typeFinContrato, desc: t.typeFinContratoDesc },
  };

  const regimeLabels: Record<AccrualRegime, string> = {
    unfairPreReform: t.regimeUnfairPreReform,
    unfairPostReform: t.regimeUnfairPostReform,
    objective: t.regimeObjective,
    collective: t.regimeCollective,
    temporaryEnd: t.regimeTemporaryEnd,
  };

  const capLabels: Record<DayCap, string> = {
    unfairCombined: t.capUnfairCombined,
    unfairAbsolute: t.capUnfairAbsolute,
    objective: t.capObjective,
    collective: t.capCollective,
  };

  const activeRegimes = REGIMES_BY_TYPE[state.terminationType];
  const activeCaps = CAPS_BY_TYPE[state.terminationType];

  const setDaysPerYear = (regime: AccrualRegime, value: string) =>
    onChange({ daysPerYear: { ...state.daysPerYear, [regime]: value } });

  const setDayCap = (cap: DayCap, value: string) =>
    onChange({ dayCap: { ...state.dayCap, [cap]: value } });

  const addBonus = () => onChange({ bonuses: [...state.bonuses, ''] });

  const setBonus = (index: number, value: string) =>
    onChange({ bonuses: state.bonuses.map((b, i) => (i === index ? value : b)) });

  const removeBonus = (index: number) =>
    onChange({ bonuses: state.bonuses.filter((_, i) => i !== index) });

  return (
    <form className="space-y-6" noValidate onSubmit={(e) => e.preventDefault()}>
      <h2 className="text-lg font-semibold text-ink-900">{t.formTitle}</h2>

      {/* Dates */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="startDate">
            {t.startDateLabel}
          </label>
          <input
            id="startDate"
            type="date"
            className={`mt-1 ${inputClass}`}
            value={state.startDate}
            max={state.endDate || undefined}
            onChange={(e) => onChange({ startDate: e.target.value })}
            aria-invalid={Boolean(errors.startDate)}
            aria-describedby={errors.startDate ? 'startDate-error' : undefined}
          />
          {errors.startDate && (
            <p id="startDate-error" className="mt-1 text-sm text-red-600">
              {errors.startDate}
            </p>
          )}
        </div>

        <div>
          <label className={labelClass} htmlFor="endDate">
            {t.endDateLabel}
          </label>
          <input
            id="endDate"
            type="date"
            className={`mt-1 ${inputClass}`}
            value={state.endDate}
            min={state.startDate || undefined}
            onChange={(e) => onChange({ endDate: e.target.value })}
            aria-invalid={Boolean(errors.endDate)}
            aria-describedby={
              errors.endDate ? 'endDate-error' : 'endDate-hint'
            }
          />
          {errors.endDate ? (
            <p id="endDate-error" className="mt-1 text-sm text-red-600">
              {errors.endDate}
            </p>
          ) : (
            <p id="endDate-hint" className="mt-1 text-sm text-ink-500">
              {t.endDateHint}
            </p>
          )}
        </div>
      </div>

      {/* Salary */}
      <fieldset className="rounded-xl border border-ink-200 bg-ink-50/60 p-4">
        <legend className="px-1 text-sm font-semibold text-ink-800">
          {t.salaryLegend}
        </legend>

        {/* Mode toggle */}
        <div
          role="radiogroup"
          aria-label={t.salaryLegend}
          className="mb-4 inline-flex rounded-lg border border-ink-200 bg-white p-0.5"
        >
          {(['annual', 'monthly'] as const).map((mode) => {
            const selected = state.salaryMode === mode;
            return (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onChange({ salaryMode: mode })}
                className={[
                  'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  selected
                    ? 'bg-brand-600 text-white'
                    : 'text-ink-600 hover:bg-ink-100',
                ].join(' ')}
              >
                {mode === 'annual' ? t.salaryModeAnnual : t.salaryModeMonthly}
              </button>
            );
          })}
        </div>

        {state.salaryMode === 'annual' ? (
          <div>
            <label className={labelClass} htmlFor="annualSalary">
              {t.annualSalaryLabel}
            </label>
            <input
              id="annualSalary"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              className={`mt-1 ${inputClass}`}
              value={state.annualSalary}
              onChange={(e) => onChange({ annualSalary: e.target.value })}
              aria-invalid={Boolean(errors.salary)}
              aria-describedby={errors.salary ? 'salary-error' : undefined}
            />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="monthlySalary">
                {t.monthlySalaryLabel}
              </label>
              <input
                id="monthlySalary"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                className={`mt-1 ${inputClass}`}
                value={state.monthlySalary}
                onChange={(e) => onChange({ monthlySalary: e.target.value })}
                aria-invalid={Boolean(errors.salary)}
                aria-describedby={errors.salary ? 'salary-error' : undefined}
              />
            </div>
            <div>
              <span className={labelClass}>{t.paymentsPerYearLabel}</span>
              <div
                role="radiogroup"
                aria-label={t.paymentsPerYearLabel}
                className="mt-1 inline-flex rounded-lg border border-ink-200 bg-white p-0.5"
              >
                {([12, 14] as const).map((n) => {
                  const selected = state.paymentsPerYear === n;
                  return (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => onChange({ paymentsPerYear: n })}
                      className={[
                        'rounded-md px-4 py-1.5 text-sm font-medium transition-colors',
                        selected
                          ? 'bg-brand-600 text-white'
                          : 'text-ink-600 hover:bg-ink-100',
                      ].join(' ')}
                    >
                      {n === 12 ? t.payments12 : t.payments14}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {errors.salary && (
          <p id="salary-error" className="mt-2 text-sm text-red-600">
            {errors.salary}
          </p>
        )}

        {/* Annual bonuses. The user can add as many as they received; their average is
            added to the annual salary used in every calculation (result and IRPF). */}
        <div className="mt-5 border-t border-ink-200 pt-4">
          <span className="text-sm font-medium text-ink-700">{t.bonusLegend}</span>

          {state.bonuses.length > 0 && (
            <ul className="mt-2 space-y-2">
              {state.bonuses.map((value, index) => {
                const inputId = `bonus-${index}`;
                const itemLabel = t.bonusItemLabel.replace('{n}', String(index + 1));
                const hasError = Boolean(errors.bonuses?.[index]);
                return (
                  <li key={index} className="flex items-start gap-2">
                    <div className="flex-1">
                      <label className="sr-only" htmlFor={inputId}>
                        {itemLabel}
                      </label>
                      <input
                        id={inputId}
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="0.01"
                        className={inputClass}
                        placeholder={itemLabel}
                        value={value}
                        onChange={(e) => setBonus(index, e.target.value)}
                        aria-invalid={hasError}
                        aria-describedby={hasError ? `${inputId}-error` : undefined}
                      />
                      {hasError && (
                        <p id={`${inputId}-error`} className="mt-1 text-sm text-red-600">
                          {t.errorBonus}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeBonus(index)}
                      aria-label={t.bonusRemoveLabel.replace('{n}', String(index + 1))}
                      className="rounded-lg border border-ink-200 bg-white px-3 py-2 text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-700"
                    >
                      ×
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <button
            type="button"
            onClick={addBonus}
            className="mt-2 inline-flex items-center gap-1 rounded-lg border border-dashed border-ink-300 bg-white px-3 py-1.5 text-sm font-medium text-brand-700 transition-colors hover:bg-brand-50"
          >
            + {t.bonusAddButton}
          </button>

          <p className="mt-2 text-xs leading-relaxed text-ink-500">{t.bonusHint}</p>
        </div>

        {state.salaryMode === 'monthly' && derivedAnnualSalary !== null && (
          <p className="mt-3 text-sm text-ink-600">
            {t.derivedAnnualLabel}:{' '}
            <span className="font-semibold text-ink-900">
              {formatEUR(derivedAnnualSalary)}
            </span>
          </p>
        )}

        {bonusAverage > 0 && (
          <p className="mt-1 text-sm text-ink-600">
            {t.bonusAverageLabel}:{' '}
            <span className="font-semibold text-ink-900">
              {formatEUR(bonusAverage)}
            </span>
          </p>
        )}

        {bonusAverage > 0 && effectiveAnnualSalary !== null && (
          <p className="mt-1 text-sm text-ink-600">
            {t.effectiveAnnualLabel}:{' '}
            <span className="font-semibold text-ink-900">
              {formatEUR(effectiveAnnualSalary)}
            </span>
          </p>
        )}

        <p className="mt-3 text-xs leading-relaxed text-ink-500">
          {t.salaryGrossHint}
        </p>
      </fieldset>

      {/* Termination type */}
      <fieldset>
        <legend className="text-sm font-semibold text-ink-800">
          {t.terminationLegend}
        </legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {TERMINATION_OPTIONS.map((type) => {
            const selected = state.terminationType === type;
            const { title, desc } = typeLabels[type];
            return (
              <label
                key={type}
                className={[
                  'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors',
                  selected
                    ? 'border-brand-500 bg-brand-50 ring-1 ring-brand-300'
                    : 'border-ink-200 bg-white hover:border-ink-300',
                ].join(' ')}
              >
                <input
                  type="radio"
                  name="terminationType"
                  value={type}
                  checked={selected}
                  onChange={() => onChange({ terminationType: type })}
                  className="mt-1 h-4 w-4 accent-brand-600"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-ink-900">
                    {title}
                  </span>
                  <span className="block text-xs text-ink-500">{desc}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* Days-per-year overrides (advanced). Only shown when the selected type has
          an accrual rate to edit — i.e. not for disciplinario (always €0). */}
      {activeRegimes.length > 0 && (
        <fieldset className="rounded-xl border border-ink-200 bg-ink-50/60 p-4">
          <legend className="px-1 text-sm font-semibold text-ink-800">
            {t.daysPerYearLegend}
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {activeRegimes.map((regime) => {
              const legalDefault = DAYS_PER_YEAR_DEFAULTS[regime];
              const inputId = `daysPerYear-${regime}`;
              const hasError = Boolean(errors.daysPerYear?.[regime]);
              return (
                <div key={regime}>
                  <label className={labelClass} htmlFor={inputId}>
                    {regimeLabels[regime]}
                  </label>
                  <input
                    id={inputId}
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.5"
                    className={`mt-1 ${inputClass}`}
                    placeholder={`${t.daysPerYearLegalPrefix} ${formatNumber(legalDefault)}`}
                    value={state.daysPerYear[regime]}
                    onChange={(e) => setDaysPerYear(regime, e.target.value)}
                    aria-invalid={hasError}
                    aria-describedby={hasError ? `${inputId}-error` : undefined}
                  />
                  {hasError && (
                    <p id={`${inputId}-error`} className="mt-1 text-sm text-red-600">
                      {t.errorDaysPerYear}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-xs leading-relaxed text-ink-500">
            {t.daysPerYearHint}
          </p>
        </fieldset>
      )}

      {/* Accumulated-days cap overrides (advanced). Only shown for types that have a
          statutory cap — improcedente (720/1260) and objetivo (360). */}
      {activeCaps.length > 0 && (
        <fieldset className="rounded-xl border border-ink-200 bg-ink-50/60 p-4">
          <legend className="px-1 text-sm font-semibold text-ink-800">
            {t.dayCapLegend}
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {activeCaps.map((cap) => {
              const legalDefault = DAY_CAP_DEFAULTS[cap];
              const inputId = `dayCap-${cap}`;
              const hasError = Boolean(errors.dayCap?.[cap]);
              return (
                <div key={cap}>
                  <label className={labelClass} htmlFor={inputId}>
                    {capLabels[cap]}
                  </label>
                  <input
                    id={inputId}
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="1"
                    className={`mt-1 ${inputClass}`}
                    placeholder={`${t.daysPerYearLegalPrefix} ${formatNumber(legalDefault)}`}
                    value={state.dayCap[cap]}
                    onChange={(e) => setDayCap(cap, e.target.value)}
                    aria-invalid={hasError}
                    aria-describedby={hasError ? `${inputId}-error` : undefined}
                  />
                  {hasError && (
                    <p id={`${inputId}-error`} className="mt-1 text-sm text-red-600">
                      {t.errorDayCap}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-xs leading-relaxed text-ink-500">
            {t.dayCapHint}
          </p>
        </fieldset>
      )}
    </form>
  );
}
