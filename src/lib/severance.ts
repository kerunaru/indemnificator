/**
 * Severance / "indemnización por despido" calculation engine for Spanish labour law
 * (Estatuto de los Trabajadores).
 *
 * This module is intentionally pure and framework-agnostic so it can be unit tested
 * in isolation and reused anywhere. It contains NO UI and NO i18n.
 *
 * IMPORTANT LEGAL CONTEXT
 * -----------------------
 * This computes ONLY the indemnización (statutory severance). It deliberately does
 * NOT compute the "finiquito" (outstanding salary, accrued-but-unused holidays, the
 * proportional part of extra payments / pagas extra), which is a separate concept.
 *
 * The dual 45/33-day rule and the day caps follow the 2012 labour reform
 * (Real Decreto-ley 3/2012, in force on 12 February 2012) and Disposición
 * transitoria 11ª of the Estatuto de los Trabajadores.
 */

/** Effective date of the 2012 labour reform (RDL 3/2012): 12 February 2012. */
export const REFORM_DATE = new Date(Date.UTC(2012, 1, 12)); // month is 0-indexed → 1 = February

/**
 * The accrual "regimes" the calculator distinguishes. Each has its own legal
 * days-per-year rate, and each can be individually overridden by the user (the law
 * value is used whenever no override is supplied).
 */
export type AccrualRegime =
  | 'unfairPreReform' // improcedente, service before 2012-02-12 → 45 d/yr
  | 'unfairPostReform' // improcedente, service from 2012-02-12 → 33 d/yr
  | 'objective' // despido objetivo → 20 d/yr
  | 'collective' // despido colectivo / ERE → 20 d/yr (statutory minimum)
  | 'temporaryEnd'; // fin de contrato temporal → 12 d/yr

/** Statutory days of salary per year, by regime (the legal defaults). */
export const DAYS_PER_YEAR_DEFAULTS: Readonly<Record<AccrualRegime, number>> = {
  unfairPreReform: 45,
  unfairPostReform: 33,
  objective: 20,
  collective: 20,
  temporaryEnd: 12,
};

/**
 * Optional per-regime overrides for the days-per-year rate. When a regime is absent
 * (or `undefined`), the statutory default in `DAYS_PER_YEAR_DEFAULTS` is used.
 */
export type DaysPerYearOverrides = Partial<Record<AccrualRegime, number>>;

/**
 * The accumulated-days caps the calculator applies (Disposición transitoria 11ª ET).
 * Like the days-per-year rates, each cap can be individually overridden by the user;
 * the statutory value is used whenever no override is supplied.
 */
export type DayCap =
  | 'unfairCombined' // improcedente: combined total cap (720 = 24 mensualidades)
  | 'unfairAbsolute' // improcedente: absolute ceiling, pre-reform-only path (1260)
  | 'objective' // despido objetivo cap (360 = 12 mensualidades)
  | 'collective'; // despido colectivo / ERE cap (360 = 12 mensualidades)

/** Statutory accumulated-days caps, by cap (the legal defaults). */
export const DAY_CAP_DEFAULTS: Readonly<Record<DayCap, number>> = {
  unfairCombined: 720,
  unfairAbsolute: 1260,
  objective: 360,
  collective: 360,
};

/**
 * Optional per-cap overrides for the accumulated-days limits. When a cap is absent
 * (or `undefined`), the statutory default in `DAY_CAP_DEFAULTS` is used.
 */
export type DayCapOverrides = Partial<Record<DayCap, number>>;

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export type TerminationType =
  | 'improcedente' // Despido improcedente (unfair dismissal)
  | 'objetivo' // Despido objetivo / procedente (objective grounds)
  | 'colectivo' // Despido colectivo / ERE (collective dismissal)
  | 'disciplinario' // Despido disciplinario / procedente (justified disciplinary)
  | 'finContrato'; // Fin de contrato temporal (end of fixed-term contract)

/** Which day-cap (if any) was applied to the final figure. */
export type AppliedCap =
  | 'none'
  | 'combined' // improcedente: combined total cap hit
  | 'preReformIsMax' // improcedente: pre-reform accrual alone exceeds the combined cap
  | 'absolute' // improcedente: absolute ceiling hit (pre-reform-only path)
  | 'objective' // objetivo cap hit
  | 'collective'; // colectivo / ERE cap hit

export interface SeveranceInput {
  /** Employment start date (date the contract began). */
  startDate: Date;
  /** Termination / dismissal date (last day, end of the relationship). */
  endDate: Date;
  /** Gross ANNUAL salary in EUR (the engine always works from the annual figure). */
  grossAnnualSalary: number;
  /** Type of termination, which selects the legal rule. */
  terminationType: TerminationType;
  /**
   * Optional per-regime overrides for the days-per-year rate. Any regime not
   * supplied here falls back to its statutory default (`DAYS_PER_YEAR_DEFAULTS`).
   */
  daysPerYearOverrides?: DaysPerYearOverrides;
  /**
   * Optional per-cap overrides for the accumulated-days limits. Any cap not supplied
   * here falls back to its statutory default (`DAY_CAP_DEFAULTS`).
   */
  dayCapOverrides?: DayCapOverrides;
}

/** Breakdown of service duration. */
export interface ServiceDuration {
  /** Whole completed years of service. */
  wholeYears: number;
  /**
   * Months counted in the trailing partial year. Per Spanish convention ("redondeo
   * al alza por meses"), any started month counts as a whole month.
   */
  trailingMonths: number;
  /** Fractional years used in the formulas: wholeYears + trailingMonths / 12. */
  fractionalYears: number;
}

/** One accrual segment (used for the dual pre/post-reform calculation). */
export interface AccrualSegment {
  /** Which accrual regime this segment belongs to. */
  regime: AccrualRegime;
  /** Days-of-salary per year applied to this segment (may be a user override). */
  daysPerYear: number;
  /** Whether `daysPerYear` is a user override rather than the statutory default. */
  isCustomRate: boolean;
  /** Fractional years of service falling within this segment. */
  years: number;
  /** Raw days of salary accrued in this segment (daysPerYear × years), uncapped. */
  days: number;
}

export interface SeveranceResult {
  terminationType: TerminationType;
  grossAnnualSalary: number;
  /** Base daily salary = grossAnnualSalary / 365. */
  dailySalary: number;
  /** Service duration breakdown. */
  service: ServiceDuration;
  /**
   * Per-regime accrual segments before caps. For `improcedente` this has up to two
   * entries (pre- and post-reform). For the other types it has a single entry
   * (empty for `disciplinario`).
   */
  segments: AccrualSegment[];
  /** Total days of salary BEFORE any cap was applied. */
  rawDays: number;
  /** Final days of salary AFTER applying caps. */
  cappedDays: number;
  /** Which cap (if any) was applied. */
  appliedCap: AppliedCap;
  /**
   * The numeric limit (in days) that actually constrained the result, or `null` when
   * no fixed cap value drove the figure (`none`, or the `preReformIsMax` case where
   * the result equals the pre-reform accrual itself).
   */
  appliedCapLimit: number | null;
  /** Whether the cap that produced `appliedCapLimit` is a user override (vs. statutory). */
  isCustomCap: boolean;
  /** Final indemnización amount in EUR = dailySalary × cappedDays. */
  amount: number;
}

/**
 * Compute service duration between two dates.
 *
 * Spanish convention: a started month counts as a full month. We therefore count
 * whole calendar months elapsed and round any leftover days up to a full month.
 *
 * Examples:
 *  - 2020-01-01 → 2023-01-01  ⇒ 3 years, 0 months  (3.0 years)
 *  - 2020-01-01 → 2023-07-01  ⇒ 3 years, 6 months  (3.5 years)
 *  - 2020-01-01 → 2023-07-02  ⇒ 3 years, 7 months  (started 7th month rounds up)
 *
 * @throws RangeError if endDate is before startDate.
 */
export function computeServiceDuration(startDate: Date, endDate: Date): ServiceDuration {
  if (endDate.getTime() < startDate.getTime()) {
    throw new RangeError('endDate must be on or after startDate');
  }

  let totalMonths =
    (endDate.getFullYear() - startDate.getFullYear()) * 12 +
    (endDate.getMonth() - startDate.getMonth());

  // If we haven't reached the same day-of-month, the current month isn't complete...
  if (endDate.getDate() < startDate.getDate()) {
    totalMonths -= 1;
  } else if (endDate.getDate() > startDate.getDate()) {
    // ...but any *started* extra month counts as a whole month (round up).
    totalMonths += 1;
  }

  if (totalMonths < 0) totalMonths = 0;

  const wholeYears = Math.floor(totalMonths / 12);
  const trailingMonths = totalMonths % 12;

  return {
    wholeYears,
    trailingMonths,
    fractionalYears: wholeYears + trailingMonths / 12,
  };
}

/**
 * Split the total fractional years of service into the portion accrued BEFORE the
 * 2012 reform date and the portion accrued FROM the reform date onward.
 *
 * The split is done on a time basis (proportion of the calendar span that falls on
 * each side of the reform date), then mapped onto the fractional years figure so it
 * stays consistent with the month-rounding convention used for the total.
 */
function splitYearsAtReform(
  startDate: Date,
  endDate: Date,
  fractionalYears: number,
): { preYears: number; postYears: number } {
  // Entirely after the reform → all post.
  if (startDate.getTime() >= REFORM_DATE.getTime()) {
    return { preYears: 0, postYears: fractionalYears };
  }
  // Entirely before the reform → all pre.
  if (endDate.getTime() <= REFORM_DATE.getTime()) {
    return { preYears: fractionalYears, postYears: 0 };
  }

  const totalSpanDays = (endDate.getTime() - startDate.getTime()) / MS_PER_DAY;
  const preSpanDays = (REFORM_DATE.getTime() - startDate.getTime()) / MS_PER_DAY;
  const preFraction = totalSpanDays > 0 ? preSpanDays / totalSpanDays : 0;

  const preYears = fractionalYears * preFraction;
  const postYears = fractionalYears - preYears;
  return { preYears, postYears };
}

/** Round a EUR amount to cents. */
function roundCents(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Resolve the days-per-year rate for a regime: use the user's override when it is a
 * valid finite, non-negative number; otherwise fall back to the statutory default.
 */
function resolveRate(
  regime: AccrualRegime,
  overrides: DaysPerYearOverrides | undefined,
): { rate: number; isCustomRate: boolean } {
  const override = overrides?.[regime];
  if (override !== undefined && Number.isFinite(override) && override >= 0) {
    return { rate: override, isCustomRate: override !== DAYS_PER_YEAR_DEFAULTS[regime] };
  }
  return { rate: DAYS_PER_YEAR_DEFAULTS[regime], isCustomRate: false };
}

/**
 * Resolve an accumulated-days cap: use the user's override when it is a valid finite,
 * non-negative number; otherwise fall back to the statutory default.
 */
function resolveCap(
  cap: DayCap,
  overrides: DayCapOverrides | undefined,
): { limit: number; isCustomCap: boolean } {
  const override = overrides?.[cap];
  if (override !== undefined && Number.isFinite(override) && override >= 0) {
    return { limit: override, isCustomCap: override !== DAY_CAP_DEFAULTS[cap] };
  }
  return { limit: DAY_CAP_DEFAULTS[cap], isCustomCap: false };
}

/**
 * Calculate the indemnización for the given input.
 *
 * @throws RangeError if endDate precedes startDate, or salary is negative.
 */
export function calculateSeverance(input: SeveranceInput): SeveranceResult {
  const {
    startDate,
    endDate,
    grossAnnualSalary,
    terminationType,
    daysPerYearOverrides,
    dayCapOverrides,
  } = input;

  if (grossAnnualSalary < 0) {
    throw new RangeError('grossAnnualSalary must be non-negative');
  }

  const service = computeServiceDuration(startDate, endDate);
  const years = service.fractionalYears;
  const dailySalary = grossAnnualSalary / 365;

  const base = {
    terminationType,
    grossAnnualSalary,
    dailySalary,
    service,
  } as const;

  switch (terminationType) {
    case 'disciplinario': {
      // Justified disciplinary dismissal: no statutory severance is owed.
      return {
        ...base,
        segments: [],
        rawDays: 0,
        cappedDays: 0,
        appliedCap: 'none',
        appliedCapLimit: null,
        isCustomCap: false,
        amount: 0,
      };
    }

    case 'finContrato': {
      // End of a fixed-term contract: 12 days per year of service. No day cap.
      const { rate, isCustomRate } = resolveRate('temporaryEnd', daysPerYearOverrides);
      const days = rate * years;
      return {
        ...base,
        segments: [{ regime: 'temporaryEnd', daysPerYear: rate, isCustomRate, years, days }],
        rawDays: days,
        cappedDays: days,
        appliedCap: 'none',
        appliedCapLimit: null,
        isCustomCap: false,
        amount: roundCents(dailySalary * days),
      };
    }

    case 'objetivo': {
      // Objective dismissal: 20 days/year, capped at 360 days (12 mensualidades).
      const { rate, isCustomRate } = resolveRate('objective', daysPerYearOverrides);
      const cap = resolveCap('objective', dayCapOverrides);
      const rawDays = rate * years;
      const capped = Math.min(rawDays, cap.limit);
      const isCapped = capped < rawDays;
      return {
        ...base,
        segments: [{ regime: 'objective', daysPerYear: rate, isCustomRate, years, days: rawDays }],
        rawDays,
        cappedDays: capped,
        appliedCap: isCapped ? 'objective' : 'none',
        appliedCapLimit: isCapped ? cap.limit : null,
        isCustomCap: isCapped ? cap.isCustomCap : false,
        amount: roundCents(dailySalary * capped),
      };
    }

    case 'colectivo': {
      // Collective dismissal (ERE): the statutory minimum matches a despido objetivo —
      // 20 days/year, capped at 360 days (12 mensualidades). ERE figures are frequently
      // improved during the consultation period; the days-per-year and cap overrides let
      // the user model a negotiated amount above this legal minimum.
      const { rate, isCustomRate } = resolveRate('collective', daysPerYearOverrides);
      const cap = resolveCap('collective', dayCapOverrides);
      const rawDays = rate * years;
      const capped = Math.min(rawDays, cap.limit);
      const isCapped = capped < rawDays;
      return {
        ...base,
        segments: [{ regime: 'collective', daysPerYear: rate, isCustomRate, years, days: rawDays }],
        rawDays,
        cappedDays: capped,
        appliedCap: isCapped ? 'collective' : 'none',
        appliedCapLimit: isCapped ? cap.limit : null,
        isCustomCap: isCapped ? cap.isCustomCap : false,
        amount: roundCents(dailySalary * capped),
      };
    }

    case 'improcedente': {
      // Unfair dismissal: dual calculation around the 2012 reform.
      const { preYears, postYears } = splitYearsAtReform(startDate, endDate, years);

      const pre = resolveRate('unfairPreReform', daysPerYearOverrides); // default 45 d/yr
      const post = resolveRate('unfairPostReform', daysPerYearOverrides); // default 33 d/yr

      const preDays = pre.rate * preYears;
      const postDays = post.rate * postYears;

      const segments: AccrualSegment[] = [];
      if (preYears > 0) {
        segments.push({
          regime: 'unfairPreReform',
          daysPerYear: pre.rate,
          isCustomRate: pre.isCustomRate,
          years: preYears,
          days: preDays,
        });
      }
      if (postYears > 0 || preYears === 0) {
        // Always show the post-reform segment for purely post-reform contracts,
        // even when postYears rounds to 0 days (keeps the breakdown meaningful).
        segments.push({
          regime: 'unfairPostReform',
          daysPerYear: post.rate,
          isCustomRate: post.isCustomRate,
          years: postYears,
          days: postDays,
        });
      }

      const rawDays = preDays + postDays;

      // Cap logic (Disposición transitoria 11ª ET). Both limits are overridable.
      const combined = resolveCap('unfairCombined', dayCapOverrides); // default 720
      const absolute = resolveCap('unfairAbsolute', dayCapOverrides); // default 1260

      let cappedDays: number;
      let appliedCap: AppliedCap;
      let appliedCapLimit: number | null;
      let isCustomCap: boolean;

      if (preDays > combined.limit) {
        // The pre-reform accrual alone already exceeds the combined cap. In that case
        // the pre-reform figure is the applicable maximum (the post-reform portion is
        // NOT added), subject to the absolute ceiling.
        if (preDays > absolute.limit) {
          cappedDays = absolute.limit;
          appliedCap = 'absolute';
          appliedCapLimit = absolute.limit;
          isCustomCap = absolute.isCustomCap;
        } else {
          cappedDays = preDays;
          appliedCap = 'preReformIsMax';
          appliedCapLimit = null; // the result is the pre-reform accrual itself
          isCustomCap = false;
        }
      } else {
        // Normal case: combined total, capped at the combined limit.
        if (rawDays > combined.limit) {
          cappedDays = combined.limit;
          appliedCap = 'combined';
          appliedCapLimit = combined.limit;
          isCustomCap = combined.isCustomCap;
        } else {
          cappedDays = rawDays;
          appliedCap = 'none';
          appliedCapLimit = null;
          isCustomCap = false;
        }
      }

      return {
        ...base,
        segments,
        rawDays,
        cappedDays,
        appliedCap,
        appliedCapLimit,
        isCustomCap,
        amount: roundCents(dailySalary * cappedDays),
      };
    }

    // No `default`: the switch is exhaustive over TerminationType. If a new variant
    // is added, TypeScript will flag the missing case here.
  }
}
