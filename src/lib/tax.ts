/**
 * IRPF (Spanish personal income tax) treatment of severance — "indemnización por
 * despido". Pure and framework-agnostic, like the severance engine; no UI, no i18n.
 *
 * MODEL (the accurate statutory treatment)
 * ----------------------------------------
 * 1. EXEMPTION (Art. 7.e LIRPF, in force since 1 Aug 2014): statutory severance is
 *    exempt from IRPF up to €180,000. Only the excess is taxable. This exemption
 *    applies to genuine dismissals (improcedente / objetivo / colectivo); the
 *    end-of-fixed-term indemnización does NOT qualify, so it is taxable from the first
 *    euro. Crucially, the exempt amount is bounded by the severance OBLIGATORY for an
 *    UNFAIR dismissal: for improcedente that is its own statutory figure, and for
 *    objetivo (art. 52.c) and colectivo/ERE the law caps the exemption at that same
 *    improcedente figure too — so anything paid above it (a rate set by agreement /
 *    pact, e.g. a negotiated ERE improvement) is taxable. That bound is supplied via
 *    `exemptionCap`.
 * 2. IRREGULAR-INCOME REDUCTION (Art. 18.2 LIRPF): when the income was generated over
 *    more than two years, the taxable part gets a 30% reduction, applied to a base
 *    capped at €300,000. For severance there is an additional taper: the cap shrinks
 *    between €700,000 and €1,000,000 of taxable income and disappears at €1,000,000.
 * 3. PROGRESSIVE SCALE: the resulting taxable base is taxed with the progressive IRPF
 *    brackets.
 *
 * IMPORTANT APPROXIMATION: real IRPF stacks the taxable severance on top of the rest
 * of the year's income and varies by autonomous community. Here the taxable base is
 * taxed standalone (from €0) using the general national scale — an estimate, not the
 * exact withholding.
 */

/** Exemption ceiling for statutory severance (Art. 7.e LIRPF). */
export const SEVERANCE_EXEMPTION_LIMIT = 180_000;

/** 30% irregular-income reduction (Art. 18.2 LIRPF) and its base cap. */
export const IRREGULAR_REDUCTION_RATE = 0.3;
export const IRREGULAR_REDUCTION_BASE_CAP = 300_000;
/** Service must EXCEED this many years for the income to count as "irregular". */
export const IRREGULAR_MIN_YEARS = 2;

/** High-amount taper of the reduction base (severance-specific). */
const TAPER_START = 700_000;
const TAPER_END = 1_000_000;

/** A marginal IRPF bracket: `rate` applies to the base between `from` and `upTo`. */
export interface TaxBracket {
  from: number;
  /** Upper bound of the bracket, or `null` for the open-ended top bracket. */
  upTo: number | null;
  rate: number;
}

/**
 * Default progressive IRPF scale — the commonly-used combined national reference
 * (state + a representative autonomous tranche). Actual rates vary by autonomous
 * community, so this is an estimate.
 */
export const DEFAULT_IRPF_BRACKETS: readonly TaxBracket[] = [
  { from: 0, upTo: 12_450, rate: 0.19 },
  { from: 12_450, upTo: 20_200, rate: 0.24 },
  { from: 20_200, upTo: 35_200, rate: 0.3 },
  { from: 35_200, upTo: 60_000, rate: 0.37 },
  { from: 60_000, upTo: 300_000, rate: 0.45 },
  { from: 300_000, upTo: null, rate: 0.47 },
];

export interface TaxBreakdown {
  /** Gross severance fed in. */
  gross: number;
  /** Part exempt from IRPF (≤ €180,000 for qualifying dismissals; 0 otherwise). */
  exemptAmount: number;
  /** Taxable severance before the irregular-income reduction. */
  taxableBeforeReduction: number;
  /** Whether the 30% irregular-income reduction was applied (service > 2 years). */
  irregularReductionApplied: boolean;
  /** Amount of the 30% reduction (0 when not applied). */
  irregularReduction: number;
  /** Taxable base the progressive scale is applied to (after the reduction). */
  taxableBase: number;
  /** IRPF computed on the taxable base. */
  tax: number;
  /** Net severance = gross − tax. */
  net: number;
  /** Effective rate over the gross severance (tax / gross); 0 when gross is 0. */
  effectiveRate: number;
}

export interface TaxOptions {
  /** Fractional years of service (drives the > 2-year irregular-income reduction). */
  serviceYears: number;
  /** Whether the €180,000 statutory exemption applies (genuine dismissals only). */
  exemptionApplies: boolean;
  /**
   * Upper bound on the exempt amount: the severance obligatory for an UNFAIR dismissal
   * (Art. 7.e LIRPF). Only that part is exempt, so any amount paid above it (e.g. a
   * negotiated/overridden rate, typical of an ERE) is taxable. The caller supplies the
   * improcedente-equivalent figure here. Defaults to `Infinity`, i.e. only the €180,000
   * ceiling applies. Ignored when `exemptionApplies` is false. Negative / non-finite
   * values are treated as no bound.
   */
  exemptionCap?: number;
  /** Override the progressive scale (defaults to `DEFAULT_IRPF_BRACKETS`). */
  brackets?: readonly TaxBracket[];
}

/** Round a EUR amount to cents. */
function roundCents(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Progressive (marginal) tax over the bracket scale. Each bracket's rate applies only
 * to the portion of `base` that falls within it.
 */
export function progressiveTax(
  base: number,
  brackets: readonly TaxBracket[] = DEFAULT_IRPF_BRACKETS,
): number {
  if (base <= 0) return 0;
  let tax = 0;
  for (const bracket of brackets) {
    if (base <= bracket.from) break;
    const upper = bracket.upTo === null ? base : Math.min(base, bracket.upTo);
    tax += (upper - bracket.from) * bracket.rate;
  }
  return tax;
}

/**
 * Base eligible for the 30% reduction: the full €300,000 cap up to €700,000 of taxable
 * income, tapering to €0 between €700,000 and €1,000,000, and €0 at or above €1,000,000.
 */
function reductionBaseCap(taxable: number): number {
  if (taxable >= TAPER_END) return 0;
  if (taxable <= TAPER_START) return IRREGULAR_REDUCTION_BASE_CAP;
  return Math.max(0, IRREGULAR_REDUCTION_BASE_CAP - (taxable - TAPER_START));
}

/**
 * Compute the IRPF treatment of a gross severance amount.
 *
 * @throws RangeError if `gross` is negative.
 */
export function computeIrpf(gross: number, options: TaxOptions): TaxBreakdown {
  if (gross < 0) throw new RangeError('gross severance must be non-negative');

  const brackets = options.brackets ?? DEFAULT_IRPF_BRACKETS;

  // The statutory bound is the legally-obligatory severance; only that part is exempt.
  // An absent / invalid value means "no bound beyond the €180,000 ceiling".
  const statutoryBound =
    options.exemptionCap !== undefined &&
    Number.isFinite(options.exemptionCap) &&
    options.exemptionCap >= 0
      ? options.exemptionCap
      : Infinity;

  const exemptAmount = options.exemptionApplies
    ? Math.min(gross, statutoryBound, SEVERANCE_EXEMPTION_LIMIT)
    : 0;
  const taxableBeforeReduction = Math.max(0, gross - exemptAmount);

  // The income is eligible for the 30% reduction whenever it is taxable and was
  // generated over more than two years of service (Art. 18.2). This is INDEPENDENT of
  // the Art. 7.e exemption: an end-of-fixed-term indemnización is not exempt, yet the
  // taxable amount still qualifies for the reduction when the contract exceeded two years.
  const reductionEligible =
    taxableBeforeReduction > 0 && options.serviceYears > IRREGULAR_MIN_YEARS;

  const irregularReduction = reductionEligible
    ? Math.min(taxableBeforeReduction, reductionBaseCap(taxableBeforeReduction)) *
      IRREGULAR_REDUCTION_RATE
    : 0;

  // Eligible but tapered to nothing (taxable income ≥ €1,000,000) counts as "not
  // applied" for reporting, since no reduction actually reached the base.
  const irregularReductionApplied = irregularReduction > 0;

  const taxableBase = taxableBeforeReduction - irregularReduction;
  const tax = roundCents(progressiveTax(taxableBase, brackets));
  const net = roundCents(gross - tax);
  const effectiveRate = gross > 0 ? tax / gross : 0;

  return {
    gross,
    exemptAmount,
    taxableBeforeReduction,
    irregularReductionApplied,
    irregularReduction: roundCents(irregularReduction),
    taxableBase: roundCents(taxableBase),
    tax,
    net,
    effectiveRate,
  };
}
