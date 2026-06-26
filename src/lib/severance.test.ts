import { describe, it, expect } from 'vitest';
import {
  calculateSeverance,
  computeServiceDuration,
  REFORM_DATE,
  type SeveranceInput,
  type TerminationType,
} from './severance';

/** Build a UTC date (year, 1-indexed month, day) to avoid TZ ambiguity in tests. */
function d(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day));
}

function input(partial: Partial<SeveranceInput> & {
  startDate: Date;
  endDate: Date;
  terminationType: TerminationType;
}): SeveranceInput {
  return {
    grossAnnualSalary: 36500, // → daily salary 100 €/day exactly (36500 / 365)
    ...partial,
  };
}

describe('computeServiceDuration', () => {
  it('counts whole years with no trailing months', () => {
    const s = computeServiceDuration(d(2020, 1, 1), d(2023, 1, 1));
    expect(s.wholeYears).toBe(3);
    expect(s.trailingMonths).toBe(0);
    expect(s.fractionalYears).toBe(3);
  });

  it('counts six trailing months as half a year', () => {
    const s = computeServiceDuration(d(2020, 1, 1), d(2023, 7, 1));
    expect(s.wholeYears).toBe(3);
    expect(s.trailingMonths).toBe(6);
    expect(s.fractionalYears).toBeCloseTo(3.5, 10);
  });

  it('rounds any started month up to a full month (Spanish convention)', () => {
    // 2020-01-01 → 2023-07-02 is 3 years, 6 full months + 1 day → 7 months.
    const s = computeServiceDuration(d(2020, 1, 1), d(2023, 7, 2));
    expect(s.wholeYears).toBe(3);
    expect(s.trailingMonths).toBe(7);
  });

  it('does not count a month that has not started', () => {
    // 2020-01-15 → 2020-02-10: same-ish, day-of-month not reached → 0 months.
    const s = computeServiceDuration(d(2020, 1, 15), d(2020, 2, 10));
    expect(s.wholeYears).toBe(0);
    expect(s.trailingMonths).toBe(0);
  });

  it('throws if end precedes start', () => {
    expect(() => computeServiceDuration(d(2023, 1, 1), d(2022, 1, 1))).toThrow(RangeError);
  });

  it('REFORM_DATE is 2012-02-12', () => {
    expect(REFORM_DATE.getUTCFullYear()).toBe(2012);
    expect(REFORM_DATE.getUTCMonth()).toBe(1); // February (0-indexed)
    expect(REFORM_DATE.getUTCDate()).toBe(12);
  });
});

describe('improcedente — hired AFTER the 2012 reform (pure 33 d/yr)', () => {
  it('applies 33 days/year with no cap for a short tenure', () => {
    // Hand check: 5 years × 33 = 165 days. Daily salary = 100 €. → 16 500 €.
    const r = calculateSeverance(
      input({
        startDate: d(2015, 1, 1),
        endDate: d(2020, 1, 1),
        terminationType: 'improcedente',
      }),
    );
    expect(r.dailySalary).toBeCloseTo(100, 10);
    expect(r.service.fractionalYears).toBe(5);
    expect(r.rawDays).toBeCloseTo(165, 6);
    expect(r.cappedDays).toBeCloseTo(165, 6);
    expect(r.appliedCap).toBe('none');
    expect(r.amount).toBeCloseTo(16500, 6);
    // Only a post-reform segment is present.
    expect(r.segments).toHaveLength(1);
    expect(r.segments[0].daysPerYear).toBe(33);
  });

  it('caps a long post-reform tenure at 720 days', () => {
    // 25 years × 33 = 825 days → capped to 720. Daily 100 € → 72 000 €.
    const r = calculateSeverance(
      input({
        startDate: d(2013, 1, 1),
        endDate: d(2038, 1, 1),
        terminationType: 'improcedente',
      }),
    );
    expect(r.rawDays).toBeCloseTo(825, 6);
    expect(r.cappedDays).toBe(720);
    expect(r.appliedCap).toBe('combined');
    expect(r.amount).toBeCloseTo(72000, 6);
  });
});

describe('improcedente — hired BEFORE the reform (dual 45/33 calc)', () => {
  it('splits accrual at the reform date and sums both regimes', () => {
    // Hired exactly 2 years before the reform, dismissed exactly 2 years after.
    // Total span: 2010-02-12 → 2014-02-12 = 4.0 years, split evenly at the reform.
    // Pre: 2 yrs × 45 = 90 d ; Post: 2 yrs × 33 = 66 d ; total 156 d (< 720, no cap).
    // Daily 100 € → 15 600 €.
    const r = calculateSeverance(
      input({
        startDate: d(2010, 2, 12),
        endDate: d(2014, 2, 12),
        terminationType: 'improcedente',
      }),
    );
    expect(r.service.fractionalYears).toBe(4);
    expect(r.segments).toHaveLength(2);
    const pre = r.segments.find((s) => s.daysPerYear === 45)!;
    const post = r.segments.find((s) => s.daysPerYear === 33)!;
    // The split is time-proportional, so leap years make the pre/post day-spans
    // slightly unequal; ~2 years each is the expected ballpark, not exact.
    expect(pre.years).toBeCloseTo(2, 1);
    expect(post.years).toBeCloseTo(2, 1);
    expect(r.rawDays).toBeCloseTo(156, 0);
    expect(r.cappedDays).toBeCloseTo(156, -1);
    expect(r.appliedCap).toBe('none');
    expect(r.amount).toBeCloseTo(15600, -1);
  });
});

describe('improcedente — caps (Disposición transitoria 11ª)', () => {
  it('caps the combined total at 720 days when pre-reform portion is below 720', () => {
    // Long pre-reform tenure but not enough to exceed 720 days on its own.
    // 2000-01-01 → 2024-01-01 (24 years). Pre portion ≈ 12.12 yrs of the span.
    // Pre days ≈ 545 (< 720) so the combined rule applies → capped at 720.
    const r = calculateSeverance(
      input({
        startDate: d(2000, 1, 1),
        endDate: d(2024, 1, 1),
        terminationType: 'improcedente',
      }),
    );
    const pre = r.segments.find((s) => s.daysPerYear === 45)!;
    expect(pre.days).toBeLessThan(720); // pre-reform alone does NOT exceed 720
    expect(r.rawDays).toBeGreaterThan(720);
    expect(r.cappedDays).toBe(720);
    expect(r.appliedCap).toBe('combined');
    expect(r.amount).toBeCloseTo(72000, 6);
  });

  it('uses the pre-reform figure as the maximum when it alone exceeds 720 days', () => {
    // Pre-reform accrual alone > 720 but < 1260 days.
    // Hired 1995-01-01, dismissed 2012-02-12 (the reform date exactly).
    // Service = 17 years 1 month ≈ 17.083 yrs, entirely PRE-reform.
    // Pre days = 45 × 17.083 ≈ 768.75 → between 720 and 1260 → pre figure is the max.
    const r = calculateSeverance(
      input({
        startDate: d(1995, 1, 1),
        endDate: REFORM_DATE,
        terminationType: 'improcedente',
      }),
    );
    const pre = r.segments.find((s) => s.daysPerYear === 45)!;
    expect(pre.days).toBeGreaterThan(720);
    expect(pre.days).toBeLessThan(1260);
    // No post-reform days added; capped days equals the pre-reform figure.
    expect(r.cappedDays).toBeCloseTo(pre.days, 6);
    expect(r.appliedCap).toBe('preReformIsMax');
  });

  it('applies the absolute 1260-day ceiling for very long pre-reform tenures', () => {
    // Hired 1980-01-01, dismissed at the reform date → ~32 years pre-reform.
    // 45 × 32.08 ≈ 1443 days → exceeds the absolute ceiling → capped at 1260.
    const r = calculateSeverance(
      input({
        startDate: d(1980, 1, 1),
        endDate: REFORM_DATE,
        terminationType: 'improcedente',
      }),
    );
    const pre = r.segments.find((s) => s.daysPerYear === 45)!;
    expect(pre.days).toBeGreaterThan(1260);
    expect(r.cappedDays).toBe(1260);
    expect(r.appliedCap).toBe('absolute');
    expect(r.amount).toBeCloseTo(126000, 6); // 1260 × 100 €
  });
});

describe('objetivo (procedente) — 20 d/yr, cap 360', () => {
  it('applies 20 days/year with no cap below the limit', () => {
    // Hand check: 10 years × 20 = 200 days (< 360). Daily 100 € → 20 000 €.
    const r = calculateSeverance(
      input({
        startDate: d(2010, 1, 1),
        endDate: d(2020, 1, 1),
        terminationType: 'objetivo',
      }),
    );
    expect(r.rawDays).toBeCloseTo(200, 6);
    expect(r.cappedDays).toBeCloseTo(200, 6);
    expect(r.appliedCap).toBe('none');
    expect(r.amount).toBeCloseTo(20000, 6);
  });

  it('caps at 360 days (12 mensualidades) for long tenures', () => {
    // 25 years × 20 = 500 days → capped to 360. Daily 100 € → 36 000 €.
    const r = calculateSeverance(
      input({
        startDate: d(1995, 1, 1),
        endDate: d(2020, 1, 1),
        terminationType: 'objetivo',
      }),
    );
    expect(r.rawDays).toBeCloseTo(500, 6);
    expect(r.cappedDays).toBe(360);
    expect(r.appliedCap).toBe('objective');
    expect(r.amount).toBeCloseTo(36000, 6);
  });
});

describe('despido colectivo (ERE) — 20 d/yr, cap 360', () => {
  it('applies the objetivo-equivalent 20 days/year with no cap below the limit', () => {
    // Hand check: 10 years × 20 = 200 days (< 360). Daily 100 € → 20 000 €.
    const r = calculateSeverance(
      input({
        startDate: d(2010, 1, 1),
        endDate: d(2020, 1, 1),
        terminationType: 'colectivo',
      }),
    );
    expect(r.segments).toHaveLength(1);
    expect(r.segments[0].regime).toBe('collective');
    expect(r.segments[0].daysPerYear).toBe(20);
    expect(r.rawDays).toBeCloseTo(200, 6);
    expect(r.cappedDays).toBeCloseTo(200, 6);
    expect(r.appliedCap).toBe('none');
    expect(r.amount).toBeCloseTo(20000, 6);
  });

  it('caps at 360 days (12 mensualidades) for long tenures', () => {
    // 25 years × 20 = 500 days → capped to 360. Daily 100 € → 36 000 €.
    const r = calculateSeverance(
      input({
        startDate: d(1995, 1, 1),
        endDate: d(2020, 1, 1),
        terminationType: 'colectivo',
      }),
    );
    expect(r.rawDays).toBeCloseTo(500, 6);
    expect(r.cappedDays).toBe(360);
    expect(r.appliedCap).toBe('collective');
    expect(r.appliedCapLimit).toBe(360);
    expect(r.isCustomCap).toBe(false);
    expect(r.amount).toBeCloseTo(36000, 6);
  });

  it('honours a negotiated days-per-year improvement above the legal minimum', () => {
    // ERE agreements commonly improve the 20-day minimum, e.g. to 33 days/year.
    // 8 years × 33 = 264 days (< 360). Daily 100 € → 26 400 €.
    const r = calculateSeverance(
      input({
        startDate: d(2012, 1, 1),
        endDate: d(2020, 1, 1),
        terminationType: 'colectivo',
        daysPerYearOverrides: { collective: 33 },
      }),
    );
    expect(r.segments[0].daysPerYear).toBe(33);
    expect(r.segments[0].isCustomRate).toBe(true);
    expect(r.rawDays).toBeCloseTo(264, 6);
    expect(r.amount).toBeCloseTo(26400, 6);
  });
});

describe('disciplinario (procedente) — €0', () => {
  it('returns zero with no segments and no cap', () => {
    const r = calculateSeverance(
      input({
        startDate: d(2010, 1, 1),
        endDate: d(2020, 1, 1),
        terminationType: 'disciplinario',
      }),
    );
    expect(r.amount).toBe(0);
    expect(r.cappedDays).toBe(0);
    expect(r.rawDays).toBe(0);
    expect(r.segments).toHaveLength(0);
    expect(r.appliedCap).toBe('none');
  });
});

describe('fin de contrato temporal — 12 d/yr', () => {
  it('applies 12 days/year with no cap', () => {
    // Hand check: 3 years × 12 = 36 days. Daily 100 € → 3 600 €.
    const r = calculateSeverance(
      input({
        startDate: d(2017, 1, 1),
        endDate: d(2020, 1, 1),
        terminationType: 'finContrato',
      }),
    );
    expect(r.rawDays).toBeCloseTo(36, 6);
    expect(r.cappedDays).toBeCloseTo(36, 6);
    expect(r.appliedCap).toBe('none');
    expect(r.amount).toBeCloseTo(3600, 6);
  });

  it('prorates partial years by month', () => {
    // 1 year + 6 months = 1.5 years × 12 = 18 days. Daily 100 € → 1 800 €.
    const r = calculateSeverance(
      input({
        startDate: d(2018, 1, 1),
        endDate: d(2019, 7, 1),
        terminationType: 'finContrato',
      }),
    );
    expect(r.service.fractionalYears).toBeCloseTo(1.5, 10);
    expect(r.cappedDays).toBeCloseTo(18, 6);
    expect(r.amount).toBeCloseTo(1800, 6);
  });
});

describe('input validation & rounding', () => {
  it('throws on negative salary', () => {
    expect(() =>
      calculateSeverance(
        input({
          startDate: d(2010, 1, 1),
          endDate: d(2020, 1, 1),
          terminationType: 'objetivo',
          grossAnnualSalary: -1,
        }),
      ),
    ).toThrow(RangeError);
  });

  it('rounds the final amount to cents', () => {
    // 30000 / 365 = 82.1917808... €/day. 1 year objetivo → 20 days.
    // 20 × 82.1917808 = 1643.8356... → rounded to 1643.84.
    const r = calculateSeverance(
      input({
        startDate: d(2019, 1, 1),
        endDate: d(2020, 1, 1),
        terminationType: 'objetivo',
        grossAnnualSalary: 30000,
      }),
    );
    expect(r.amount).toBe(1643.84);
  });
});

describe('days-per-year overrides', () => {
  it('uses the legal default when no override is supplied', () => {
    const r = calculateSeverance(
      input({
        startDate: d(2010, 1, 1),
        endDate: d(2020, 1, 1),
        terminationType: 'objetivo',
      }),
    );
    expect(r.segments[0].daysPerYear).toBe(20);
    expect(r.segments[0].isCustomRate).toBe(false);
  });

  it('falls back to the legal default when overrides is an empty object', () => {
    const r = calculateSeverance(
      input({
        startDate: d(2010, 1, 1),
        endDate: d(2020, 1, 1),
        terminationType: 'objetivo',
        daysPerYearOverrides: {},
      }),
    );
    expect(r.segments[0].daysPerYear).toBe(20);
    expect(r.segments[0].isCustomRate).toBe(false);
  });

  it('applies an objetivo override and flags it as custom', () => {
    // 10 years × 25 (custom) = 250 days (< 360). Daily 100 € → 25 000 €.
    const r = calculateSeverance(
      input({
        startDate: d(2010, 1, 1),
        endDate: d(2020, 1, 1),
        terminationType: 'objetivo',
        daysPerYearOverrides: { objective: 25 },
      }),
    );
    expect(r.segments[0].daysPerYear).toBe(25);
    expect(r.segments[0].isCustomRate).toBe(true);
    expect(r.rawDays).toBeCloseTo(250, 6);
    expect(r.amount).toBeCloseTo(25000, 6);
  });

  it('treats an override equal to the legal value as not custom', () => {
    const r = calculateSeverance(
      input({
        startDate: d(2010, 1, 1),
        endDate: d(2020, 1, 1),
        terminationType: 'objetivo',
        daysPerYearOverrides: { objective: 20 },
      }),
    );
    expect(r.segments[0].daysPerYear).toBe(20);
    expect(r.segments[0].isCustomRate).toBe(false);
  });

  it('still applies the 360-day cap when the override pushes past it', () => {
    // 10 years × 50 (custom) = 500 days → capped at 360. Daily 100 € → 36 000 €.
    const r = calculateSeverance(
      input({
        startDate: d(2010, 1, 1),
        endDate: d(2020, 1, 1),
        terminationType: 'objetivo',
        daysPerYearOverrides: { objective: 50 },
      }),
    );
    expect(r.rawDays).toBeCloseTo(500, 6);
    expect(r.cappedDays).toBe(360);
    expect(r.appliedCap).toBe('objective');
    expect(r.amount).toBeCloseTo(36000, 6);
  });

  it('overrides both improcedente regimes independently', () => {
    // Hired before the reform; override pre→40, post→30.
    // 2010-02-12 → 2014-02-12 = 4 yrs, split ~2/2.
    // Pre ≈ 2 × 40 = 80 ; Post ≈ 2 × 30 = 60 ; total ≈ 140 days (< 720).
    const r = calculateSeverance(
      input({
        startDate: d(2010, 2, 12),
        endDate: d(2014, 2, 12),
        terminationType: 'improcedente',
        daysPerYearOverrides: { unfairPreReform: 40, unfairPostReform: 30 },
      }),
    );
    const pre = r.segments.find((s) => s.regime === 'unfairPreReform')!;
    const post = r.segments.find((s) => s.regime === 'unfairPostReform')!;
    expect(pre.daysPerYear).toBe(40);
    expect(pre.isCustomRate).toBe(true);
    expect(post.daysPerYear).toBe(30);
    expect(post.isCustomRate).toBe(true);
    expect(r.rawDays).toBeCloseTo(140, 0);
  });

  it('applies a finContrato override', () => {
    // 3 years × 20 (custom) = 60 days. Daily 100 € → 6 000 €.
    const r = calculateSeverance(
      input({
        startDate: d(2017, 1, 1),
        endDate: d(2020, 1, 1),
        terminationType: 'finContrato',
        daysPerYearOverrides: { temporaryEnd: 20 },
      }),
    );
    expect(r.segments[0].daysPerYear).toBe(20);
    expect(r.segments[0].isCustomRate).toBe(true);
    expect(r.amount).toBeCloseTo(6000, 6);
  });

  it('allows a zero override (e.g. exempt temporary contract)', () => {
    const r = calculateSeverance(
      input({
        startDate: d(2017, 1, 1),
        endDate: d(2020, 1, 1),
        terminationType: 'finContrato',
        daysPerYearOverrides: { temporaryEnd: 0 },
      }),
    );
    expect(r.segments[0].daysPerYear).toBe(0);
    expect(r.amount).toBe(0);
  });

  it('ignores an invalid (negative) override and uses the legal default', () => {
    const r = calculateSeverance(
      input({
        startDate: d(2010, 1, 1),
        endDate: d(2020, 1, 1),
        terminationType: 'objetivo',
        daysPerYearOverrides: { objective: -5 },
      }),
    );
    expect(r.segments[0].daysPerYear).toBe(20); // fell back to the law
    expect(r.segments[0].isCustomRate).toBe(false);
  });
});

describe('accumulated-days cap overrides', () => {
  it('reports the statutory limit and flags it as not custom when objetivo is capped', () => {
    // 25 years × 20 = 500 → capped at the statutory 360. isCustomCap must be false.
    const r = calculateSeverance(
      input({
        startDate: d(1995, 1, 1),
        endDate: d(2020, 1, 1),
        terminationType: 'objetivo',
      }),
    );
    expect(r.appliedCap).toBe('objective');
    expect(r.appliedCapLimit).toBe(360);
    expect(r.isCustomCap).toBe(false);
  });

  it('applies a custom objetivo cap and flags it as custom', () => {
    // 25 years × 20 = 500 → custom cap 400 → capped at 400. Daily 100 € → 40 000 €.
    const r = calculateSeverance(
      input({
        startDate: d(1995, 1, 1),
        endDate: d(2020, 1, 1),
        terminationType: 'objetivo',
        dayCapOverrides: { objective: 400 },
      }),
    );
    expect(r.cappedDays).toBe(400);
    expect(r.appliedCap).toBe('objective');
    expect(r.appliedCapLimit).toBe(400);
    expect(r.isCustomCap).toBe(true);
    expect(r.amount).toBeCloseTo(40000, 6);
  });

  it('lets a higher custom cap remove the limit entirely', () => {
    // 25 years × 20 = 500. Raise the objetivo cap to 600 → no longer hit.
    const r = calculateSeverance(
      input({
        startDate: d(1995, 1, 1),
        endDate: d(2020, 1, 1),
        terminationType: 'objetivo',
        dayCapOverrides: { objective: 600 },
      }),
    );
    expect(r.cappedDays).toBeCloseTo(500, 6);
    expect(r.appliedCap).toBe('none');
    expect(r.appliedCapLimit).toBe(null);
    expect(r.isCustomCap).toBe(false);
    expect(r.amount).toBeCloseTo(50000, 6);
  });

  it('treats an objetivo cap override equal to the legal value as not custom', () => {
    const r = calculateSeverance(
      input({
        startDate: d(1995, 1, 1),
        endDate: d(2020, 1, 1),
        terminationType: 'objetivo',
        dayCapOverrides: { objective: 360 },
      }),
    );
    expect(r.appliedCap).toBe('objective');
    expect(r.isCustomCap).toBe(false);
  });

  it('ignores an invalid (negative) cap override and uses the legal default', () => {
    const r = calculateSeverance(
      input({
        startDate: d(1995, 1, 1),
        endDate: d(2020, 1, 1),
        terminationType: 'objetivo',
        dayCapOverrides: { objective: -100 },
      }),
    );
    expect(r.cappedDays).toBe(360); // fell back to the statutory cap
    expect(r.isCustomCap).toBe(false);
  });

  it('applies a custom combined cap to improcedente', () => {
    // 25 years × 33 = 825 (post-reform). Custom combined cap 700 → capped at 700.
    const r = calculateSeverance(
      input({
        startDate: d(2013, 1, 1),
        endDate: d(2038, 1, 1),
        terminationType: 'improcedente',
        dayCapOverrides: { unfairCombined: 700 },
      }),
    );
    expect(r.rawDays).toBeCloseTo(825, 6);
    expect(r.cappedDays).toBe(700);
    expect(r.appliedCap).toBe('combined');
    expect(r.appliedCapLimit).toBe(700);
    expect(r.isCustomCap).toBe(true);
    expect(r.amount).toBeCloseTo(70000, 6);
  });

  it('applies a custom absolute ceiling on the pre-reform-only path', () => {
    // Hired 1980, dismissed at the reform date → ~32 yrs pre-reform → 45 × 32.08 ≈ 1443.
    // Custom absolute ceiling 1300 → capped at 1300 (still exceeds the 720 combined cap).
    const r = calculateSeverance(
      input({
        startDate: d(1980, 1, 1),
        endDate: REFORM_DATE,
        terminationType: 'improcedente',
        dayCapOverrides: { unfairAbsolute: 1300 },
      }),
    );
    const pre = r.segments.find((s) => s.regime === 'unfairPreReform')!;
    expect(pre.days).toBeGreaterThan(1300);
    expect(r.cappedDays).toBe(1300);
    expect(r.appliedCap).toBe('absolute');
    expect(r.appliedCapLimit).toBe(1300);
    expect(r.isCustomCap).toBe(true);
    expect(r.amount).toBeCloseTo(130000, 6); // 1300 × 100 €
  });
});
