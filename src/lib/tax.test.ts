import { describe, it, expect } from 'vitest';
import {
  computeIrpf,
  progressiveTax,
  SEVERANCE_EXEMPTION_LIMIT,
  DEFAULT_IRPF_BRACKETS,
} from './tax';

describe('progressiveTax', () => {
  it('is zero for a non-positive base', () => {
    expect(progressiveTax(0)).toBe(0);
    expect(progressiveTax(-100)).toBe(0);
  });

  it('taxes within the first bracket at 19%', () => {
    expect(progressiveTax(10_000)).toBeCloseTo(1_900, 6); // 10 000 × 19%
  });

  it('applies each marginal bracket to its own slice', () => {
    // 20 000 → 12 450×19% + (20 000−12 450)×24% = 2 365.5 + 1 812 = 4 177.5
    expect(progressiveTax(20_000)).toBeCloseTo(4_177.5, 6);
  });

  it('handles the open-ended top bracket', () => {
    // 1 000 000 across all brackets, top slice (700 000) at 47%.
    // 2 365.5 + 1 860 + 4 500 + 9 176 + 108 000 + 329 000 = 454 901.5
    expect(progressiveTax(1_000_000)).toBeCloseTo(454_901.5, 6);
  });
});

describe('computeIrpf — exemption (Art. 7.e)', () => {
  it('leaves severance under €180,000 fully exempt → €0 tax, net = gross', () => {
    const r = computeIrpf(100_000, { serviceYears: 10, exemptionApplies: true });
    expect(r.exemptAmount).toBe(100_000);
    expect(r.taxableBeforeReduction).toBe(0);
    expect(r.tax).toBe(0);
    expect(r.net).toBe(100_000);
    expect(r.effectiveRate).toBe(0);
  });

  it('treats exactly €180,000 as fully exempt', () => {
    const r = computeIrpf(SEVERANCE_EXEMPTION_LIMIT, {
      serviceYears: 10,
      exemptionApplies: true,
    });
    expect(r.exemptAmount).toBe(180_000);
    expect(r.tax).toBe(0);
    expect(r.net).toBe(180_000);
  });

  it('taxes only the excess above €180,000', () => {
    // Gross 200 000 → exempt 180 000, taxable 20 000. Service 10 yrs → 30% reduction.
    // Reduced base = 20 000 × 0.7 = 14 000.
    // IRPF(14 000) = 12 450×19% + (14 000−12 450)×24% = 2 365.5 + 372 = 2 737.5
    const r = computeIrpf(200_000, { serviceYears: 10, exemptionApplies: true });
    expect(r.exemptAmount).toBe(180_000);
    expect(r.taxableBeforeReduction).toBe(20_000);
    expect(r.irregularReductionApplied).toBe(true);
    expect(r.irregularReduction).toBeCloseTo(6_000, 6);
    expect(r.taxableBase).toBeCloseTo(14_000, 6);
    expect(r.tax).toBeCloseTo(2_737.5, 6);
    expect(r.net).toBeCloseTo(197_262.5, 6);
    expect(r.effectiveRate).toBeCloseTo(2_737.5 / 200_000, 10);
  });
});

describe('computeIrpf — statutory exemption cap (negotiated excess, e.g. ERE)', () => {
  it('exempts only up to the statutory bound and taxes the excess', () => {
    // ERE paid 80 000 gross but the improcedente-equivalent bound is only 50 000.
    // Exempt = 50 000; taxable = 30 000. Service 10 yrs → 30% reduction → base 21 000.
    // IRPF(21 000) = 12 450×19% + (20 200−12 450)×24% + (21 000−20 200)×30%
    //             = 2 365.5 + 1 860 + 240 = 4 465.5
    const r = computeIrpf(80_000, {
      serviceYears: 10,
      exemptionApplies: true,
      exemptionCap: 50_000,
    });
    expect(r.exemptAmount).toBe(50_000);
    expect(r.taxableBeforeReduction).toBe(30_000);
    expect(r.irregularReductionApplied).toBe(true);
    expect(r.irregularReduction).toBeCloseTo(9_000, 6);
    expect(r.taxableBase).toBeCloseTo(21_000, 6);
    expect(r.tax).toBeCloseTo(4_465.5, 6);
    expect(r.net).toBeCloseTo(75_534.5, 6);
  });

  it('leaves the gross fully exempt when it does not exceed the statutory bound', () => {
    // No negotiated excess: gross equals the statutory amount → wholly exempt.
    const r = computeIrpf(50_000, {
      serviceYears: 10,
      exemptionApplies: true,
      exemptionCap: 50_000,
    });
    expect(r.exemptAmount).toBe(50_000);
    expect(r.taxableBeforeReduction).toBe(0);
    expect(r.tax).toBe(0);
    expect(r.net).toBe(50_000);
  });

  it('still caps the exempt part at €180,000 even with a higher statutory bound', () => {
    // Statutory bound 250 000 but the €180k ceiling still wins → taxable 70 000.
    const r = computeIrpf(250_000, {
      serviceYears: 10,
      exemptionApplies: true,
      exemptionCap: 250_000,
    });
    expect(r.exemptAmount).toBe(180_000);
    expect(r.taxableBeforeReduction).toBe(70_000);
  });

  it('ignores the cap entirely when the exemption does not apply', () => {
    // exemptionApplies = false → nothing exempt regardless of the cap.
    const r = computeIrpf(50_000, {
      serviceYears: 10,
      exemptionApplies: false,
      exemptionCap: 50_000,
    });
    expect(r.exemptAmount).toBe(0);
    expect(r.taxableBeforeReduction).toBe(50_000);
  });

  it('treats a non-finite / negative cap as no bound (only the €180k ceiling applies)', () => {
    const unbounded = computeIrpf(100_000, {
      serviceYears: 10,
      exemptionApplies: true,
      exemptionCap: -1,
    });
    expect(unbounded.exemptAmount).toBe(100_000);
    expect(unbounded.tax).toBe(0);
  });
});

describe('computeIrpf — irregular-income reduction (Art. 18.2)', () => {
  it('does NOT apply the 30% reduction when service is 2 years or less', () => {
    // Gross 200 000, service exactly 2 yrs → no reduction. Taxable base = 20 000.
    // IRPF(20 000) = 4 177.5
    const r = computeIrpf(200_000, { serviceYears: 2, exemptionApplies: true });
    expect(r.irregularReductionApplied).toBe(false);
    expect(r.irregularReduction).toBe(0);
    expect(r.taxableBase).toBeCloseTo(20_000, 6);
    expect(r.tax).toBeCloseTo(4_177.5, 6);
  });

  it('tapers the reduction base between €700k and €1M of taxable income', () => {
    // Gross 980 000 → taxable 800 000 (in the taper band).
    // Cap = 300 000 − (800 000 − 700 000) = 200 000 → reduction = 200 000 × 30% = 60 000.
    const r = computeIrpf(980_000, { serviceYears: 20, exemptionApplies: true });
    expect(r.taxableBeforeReduction).toBe(800_000);
    expect(r.irregularReduction).toBeCloseTo(60_000, 6);
    expect(r.taxableBase).toBeCloseTo(740_000, 6);
  });

  it('removes the reduction entirely once taxable income reaches €1,000,000', () => {
    // Gross 1 180 000 → taxable 1 000 000 → cap 0 → no reduction.
    const r = computeIrpf(1_180_000, { serviceYears: 20, exemptionApplies: true });
    expect(r.taxableBeforeReduction).toBe(1_000_000);
    expect(r.irregularReductionApplied).toBe(false);
    expect(r.irregularReduction).toBe(0);
    expect(r.taxableBase).toBeCloseTo(1_000_000, 6);
    expect(r.tax).toBeCloseTo(454_901.5, 6);
  });
});

describe('computeIrpf — non-exempt income (e.g. end of fixed-term contract)', () => {
  it('taxes the whole amount but still applies the 30% reduction when service > 2 yrs', () => {
    // Fin de contrato: exemptionApplies = false → taxable = full 5 000. The Art. 18.2
    // reduction is independent of the exemption, so service 3 yrs (> 2) still reduces
    // the base: 5 000 × 0.7 = 3 500. IRPF(3 500) = 3 500 × 19% = 665.
    const r = computeIrpf(5_000, { serviceYears: 3, exemptionApplies: false });
    expect(r.exemptAmount).toBe(0);
    expect(r.taxableBeforeReduction).toBe(5_000);
    expect(r.irregularReductionApplied).toBe(true);
    expect(r.irregularReduction).toBeCloseTo(1_500, 6);
    expect(r.taxableBase).toBeCloseTo(3_500, 6);
    expect(r.tax).toBeCloseTo(665, 6);
    expect(r.net).toBeCloseTo(4_335, 6);
  });

  it('applies no reduction when non-exempt income was generated in 2 years or less', () => {
    // Fin de contrato with service exactly 2 yrs → no reduction. IRPF(5 000) = 950.
    const r = computeIrpf(5_000, { serviceYears: 2, exemptionApplies: false });
    expect(r.exemptAmount).toBe(0);
    expect(r.taxableBeforeReduction).toBe(5_000);
    expect(r.irregularReductionApplied).toBe(false);
    expect(r.tax).toBeCloseTo(950, 6);
    expect(r.net).toBeCloseTo(4_050, 6);
  });
});

describe('computeIrpf — edge cases', () => {
  it('returns all zeros for a €0 severance', () => {
    const r = computeIrpf(0, { serviceYears: 5, exemptionApplies: true });
    expect(r.exemptAmount).toBe(0);
    expect(r.tax).toBe(0);
    expect(r.net).toBe(0);
    expect(r.effectiveRate).toBe(0);
  });

  it('throws on a negative gross', () => {
    expect(() => computeIrpf(-1, { serviceYears: 5, exemptionApplies: true })).toThrow(
      RangeError,
    );
  });

  it('accepts a custom bracket scale', () => {
    // Flat 25% scale over a 40 000 taxable base (gross 220 000, no reduction).
    const flat = [{ from: 0, upTo: null, rate: 0.25 }];
    const r = computeIrpf(220_000, {
      serviceYears: 2,
      exemptionApplies: true,
      brackets: flat,
    });
    expect(r.taxableBase).toBeCloseTo(40_000, 6);
    expect(r.tax).toBeCloseTo(10_000, 6); // 40 000 × 25%
  });

  it('ships the expected default scale', () => {
    expect(DEFAULT_IRPF_BRACKETS[0]).toEqual({ from: 0, upTo: 12_450, rate: 0.19 });
    expect(DEFAULT_IRPF_BRACKETS[DEFAULT_IRPF_BRACKETS.length - 1].rate).toBe(0.47);
  });
});
