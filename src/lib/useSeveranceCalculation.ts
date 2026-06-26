import { useMemo } from 'react';
import type { FieldErrors, FormState } from '../components/SeveranceForm';
import type { Translation } from '../i18n/translations';
import { parseIsoDate } from './format';
import {
  calculateSeverance,
  type AccrualRegime,
  type DayCap,
  type DayCapOverrides,
  type DaysPerYearOverrides,
  type SeveranceResult,
  type TerminationType,
} from './severance';
import { computeIrpf, type TaxBreakdown } from './tax';

export interface CalculationView {
  errors: FieldErrors;
  /** Annual salary derived from the current inputs, or null if not valid. */
  derivedAnnualSalary: number | null;
  /** The computed result, or null when the inputs are incomplete/invalid. */
  result: SeveranceResult | null;
  /** IRPF treatment of the result, or null when there is no result. */
  tax: TaxBreakdown | null;
}

/**
 * The €180,000 statutory exemption applies to genuine dismissals (improcedente,
 * objetivo and colectivo/ERE). The end-of-fixed-term indemnización does not qualify,
 * and disciplinario is €0, so neither claims the exemption.
 */
const EXEMPTION_BY_TYPE: Record<TerminationType, boolean> = {
  improcedente: true,
  objetivo: true,
  colectivo: true,
  disciplinario: false,
  finContrato: false,
};

/** Parse a raw numeric input string; returns null when blank or invalid. */
function parsePositiveNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const value = Number(trimmed.replace(',', '.'));
  if (!Number.isFinite(value) || value <= 0) return null;
  return value;
}

const REGIME_KEYS: AccrualRegime[] = [
  'unfairPreReform',
  'unfairPostReform',
  'objective',
  'collective',
  'temporaryEnd',
];

const CAP_KEYS: DayCap[] = ['unfairCombined', 'unfairAbsolute', 'objective', 'collective'];

/**
 * Build the per-regime days-per-year overrides from their raw string inputs.
 * A blank field means "use the legal default" (so it is simply omitted). A present
 * value must be a finite, non-negative number; otherwise it is flagged as an error.
 */
function parseDaysPerYearOverrides(state: FormState): {
  overrides: DaysPerYearOverrides;
  errors: Partial<Record<AccrualRegime, true>>;
} {
  const overrides: DaysPerYearOverrides = {};
  const errors: Partial<Record<AccrualRegime, true>> = {};

  for (const regime of REGIME_KEYS) {
    const raw = state.daysPerYear[regime]?.trim() ?? '';
    if (raw === '') continue; // blank → fall back to the law
    const value = Number(raw.replace(',', '.'));
    if (!Number.isFinite(value) || value < 0) {
      errors[regime] = true;
    } else {
      overrides[regime] = value;
    }
  }

  return { overrides, errors };
}

/**
 * Build the per-cap accumulated-days overrides from their raw string inputs, with the
 * same blank-means-default / invalid-is-an-error contract as the days-per-year fields.
 */
function parseDayCapOverrides(state: FormState): {
  overrides: DayCapOverrides;
  errors: Partial<Record<DayCap, true>>;
} {
  const overrides: DayCapOverrides = {};
  const errors: Partial<Record<DayCap, true>> = {};

  for (const cap of CAP_KEYS) {
    const raw = state.dayCap[cap]?.trim() ?? '';
    if (raw === '') continue; // blank → fall back to the law
    const value = Number(raw.replace(',', '.'));
    if (!Number.isFinite(value) || value < 0) {
      errors[cap] = true;
    } else {
      overrides[cap] = value;
    }
  }

  return { overrides, errors };
}

/**
 * Derive validation errors, the annual salary figure, and the severance result
 * from the current form state. Pure derivation memoised on its inputs — the form
 * stays the single source of truth and the result recomputes as the user types.
 */
export function useSeveranceCalculation(
  state: FormState,
  t: Translation,
): CalculationView {
  return useMemo<CalculationView>(() => {
    const errors: FieldErrors = {};

    const start = parseIsoDate(state.startDate);
    const end = parseIsoDate(state.endDate);

    if (!start) errors.startDate = t.errorMissingStart;
    if (!end) errors.endDate = t.errorMissingEnd;
    if (start && end && end.getTime() < start.getTime()) {
      errors.endDate = t.errorEndBeforeStart;
    }

    // Derive the annual salary from whichever salary mode is active.
    let derivedAnnualSalary: number | null;
    if (state.salaryMode === 'annual') {
      derivedAnnualSalary = parsePositiveNumber(state.annualSalary);
    } else {
      const monthly = parsePositiveNumber(state.monthlySalary);
      derivedAnnualSalary = monthly === null ? null : monthly * state.paymentsPerYear;
    }

    if (derivedAnnualSalary === null) {
      errors.salary = t.errorSalary;
    }

    // Days-per-year overrides: blank fields fall back to the law; invalid entries
    // (negative / non-numeric) are blocking errors.
    const { overrides, errors: dpyErrors } = parseDaysPerYearOverrides(state);
    if (Object.keys(dpyErrors).length > 0) {
      errors.daysPerYear = { ...dpyErrors };
    }

    // Accumulated-days cap overrides: same blank-means-law / invalid-is-error contract.
    const { overrides: capOverrides, errors: capErrors } = parseDayCapOverrides(state);
    if (Object.keys(capErrors).length > 0) {
      errors.dayCap = { ...capErrors };
    }

    const hasBlockingError =
      Boolean(errors.startDate) ||
      Boolean(errors.endDate) ||
      Boolean(errors.salary) ||
      Boolean(errors.daysPerYear) ||
      Boolean(errors.dayCap);

    let result: SeveranceResult | null = null;
    if (!hasBlockingError && start && end && derivedAnnualSalary !== null) {
      result = calculateSeverance({
        startDate: start,
        endDate: end,
        grossAnnualSalary: derivedAnnualSalary,
        terminationType: state.terminationType,
        daysPerYearOverrides: overrides,
        dayCapOverrides: capOverrides,
      });
    }

    // IRPF on the computed severance. The exemption regime depends on the dismissal
    // type; the > 2-year irregular-income reduction uses the fractional service years.
    let tax: TaxBreakdown | null = null;
    if (result && start && end && derivedAnnualSalary !== null) {
      const exemptionApplies = EXEMPTION_BY_TYPE[result.terminationType];
      // Only the legally-obligatory severance is IRPF-exempt (Art. 7.e LIRPF). That
      // reference is the same calculation run with the STATUTORY rates and caps (no
      // overrides), so any amount paid above it — e.g. a rate negotiated in an ERE,
      // entered as a days-per-year override — is taxable. Recomputing with the same
      // dates/salary but no overrides yields that bound; with no overrides it simply
      // equals the gross, leaving the exemption unaffected.
      const exemptionCap = exemptionApplies
        ? calculateSeverance({
            startDate: start,
            endDate: end,
            grossAnnualSalary: derivedAnnualSalary,
            terminationType: result.terminationType,
          }).amount
        : undefined;
      tax = computeIrpf(result.amount, {
        serviceYears: result.service.fractionalYears,
        exemptionApplies,
        exemptionCap,
      });
    }

    return { errors, derivedAnnualSalary, result, tax };
  }, [state, t]);
}
