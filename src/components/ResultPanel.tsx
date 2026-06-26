import { useI18n } from '../i18n/i18n-context';
import type {
  AccrualRegime,
  AppliedCap,
  SeveranceResult,
  TerminationType,
} from '../lib/severance';
import type { TaxBreakdown } from '../lib/tax';
import { formatEUR, formatNumber } from '../lib/format';

interface ResultPanelProps {
  /** The computed result, or null when inputs are incomplete/invalid. */
  result: SeveranceResult | null;
  /** IRPF treatment of the result, or null when there is no result. */
  tax: TaxBreakdown | null;
}

/** A labelled row in the breakdown list. */
function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <dt className="text-sm text-ink-600">{label}</dt>
      <dd className="text-sm font-medium text-ink-900 tabular-nums">{value}</dd>
    </div>
  );
}

export function ResultPanel({ result, tax }: ResultPanelProps) {
  const { t } = useI18n();

  if (!result) {
    return (
      <div className="flex h-full min-h-48 items-center justify-center rounded-xl border border-dashed border-ink-300 p-6 text-center text-sm text-ink-500">
        {t.resultEmpty}
      </div>
    );
  }

  const ruleText: Record<TerminationType, string> = {
    improcedente: t.rule_improcedente,
    objetivo: t.rule_objetivo,
    colectivo: t.rule_colectivo,
    disciplinario: t.rule_disciplinario,
    finContrato: t.rule_finContrato,
  };

  const capText: Record<AppliedCap, string> = {
    none: t.cap_none,
    combined: t.cap_combined,
    preReformIsMax: t.cap_preReformIsMax,
    absolute: t.cap_absolute,
    objective: t.cap_objective,
    collective: t.cap_collective,
  };

  // Interpolate the actual applied limit (which may be a user override) into the
  // cap message. Messages without a `{days}` token are left unchanged.
  const capMessage =
    result.appliedCapLimit !== null
      ? capText[result.appliedCap].replace('{days}', formatNumber(result.appliedCapLimit))
      : capText[result.appliedCap];

  const segmentLabel: Record<AccrualRegime, string> = {
    unfairPreReform: t.segmentPre,
    unfairPostReform: t.segmentPost,
    objective: t.segmentObjetivo,
    collective: t.segmentColectivo,
    temporaryEnd: t.segmentFinContrato,
  };

  const usedCustomRate = result.segments.some((s) => s.isCustomRate);

  const { service } = result;
  const serviceText =
    `${service.wholeYears} ${t.yearsUnit}` +
    (service.trailingMonths > 0
      ? ` ${service.trailingMonths} ${t.monthsUnit}`
      : '');

  const note =
    result.terminationType === 'disciplinario'
      ? t.noteDisciplinario
      : result.terminationType === 'finContrato'
        ? t.noteFinContrato
        : result.terminationType === 'colectivo'
          ? t.noteColectivo
          : null;

  return (
    <div className="space-y-5">
      {/* Headline amount */}
      <div className="rounded-2xl bg-brand-700 p-5 text-white shadow-md">
        <p className="text-sm font-medium text-brand-100">{t.estimatedAmount}</p>
        <p
          className="mt-1 text-3xl font-bold tracking-tight tabular-nums sm:text-4xl"
          aria-live="polite"
        >
          {formatEUR(result.amount)}
        </p>
      </div>

      {/* Rule used */}
      <div className="rounded-xl border border-ink-200 bg-white p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">
          {t.ruleUsedLabel}
        </p>
        <p className="mt-1 text-sm text-ink-700">
          {ruleText[result.terminationType]}
        </p>
      </div>

      {/* Breakdown */}
      <div className="rounded-xl border border-ink-200 bg-white p-4">
        <h3 className="text-sm font-semibold text-ink-900">{t.breakdownTitle}</h3>
        <dl className="mt-2 divide-y divide-ink-100">
          <Row
            label={t.dailySalary}
            value={`${formatEUR(result.dailySalary)} / ${t.daysUnit.slice(0, -1)}`}
          />
          <Row label={t.serviceTime} value={serviceText} />

          {result.segments.map((seg) => (
            <Row
              key={seg.regime}
              label={segmentLabel[seg.regime]}
              value={
                `${formatNumber(seg.years)} ${t.yearsUnit} × ${formatNumber(seg.daysPerYear)}` +
                (seg.isCustomRate ? ` ${t.customRateTag}` : '') +
                ` = ${formatNumber(seg.days)} ${t.daysUnit}`
              }
            />
          ))}

          {result.terminationType !== 'disciplinario' && (
            <>
              <Row
                label={t.rawDaysTotal}
                value={`${formatNumber(result.rawDays)} ${t.daysUnit}`}
              />
              <Row
                label={t.cappedDaysTotal}
                value={`${formatNumber(result.cappedDays)} ${t.daysUnit}`}
              />
            </>
          )}
        </dl>

        {/* Cap explanation, only when a cap actually changed the figure. */}
        {result.appliedCap !== 'none' && (
          <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
            {capMessage}
          </p>
        )}

        {/* Notice when one or more days-per-year rates were customised. */}
        {usedCustomRate && (
          <p className="mt-3 rounded-lg bg-brand-50 p-3 text-xs text-brand-800">
            {t.customRateNotice}
          </p>
        )}

        {/* Notice when the applied cap was a custom (non-statutory) limit. */}
        {result.isCustomCap && (
          <p className="mt-3 rounded-lg bg-brand-50 p-3 text-xs text-brand-800">
            {t.customCapNotice}
          </p>
        )}
      </div>

      {/* IRPF / tax, only when there is a positive severance to tax. */}
      {tax && result.amount > 0 && (
        <div className="rounded-xl border border-ink-200 bg-white p-4">
          <h3 className="text-sm font-semibold text-ink-900">{t.taxTitle}</h3>
          <dl className="mt-2 divide-y divide-ink-100">
            <Row label={t.taxGross} value={formatEUR(tax.gross)} />
            <Row label={t.taxExempt} value={`− ${formatEUR(tax.exemptAmount)}`} />
            {tax.irregularReductionApplied && (
              <Row
                label={t.taxIrregularReduction}
                value={`− ${formatEUR(tax.irregularReduction)}`}
              />
            )}
            <Row label={t.taxableBaseLabel} value={formatEUR(tax.taxableBase)} />
            <Row
              label={t.taxWithheld}
              value={
                `− ${formatEUR(tax.tax)}` +
                ` (${t.taxEffectiveRate} ${formatNumber(
                  Math.round(tax.effectiveRate * 10000) / 100,
                )} %)`
              }
            />
          </dl>

          {/* Net headline */}
          <div className="mt-3 flex items-baseline justify-between gap-4 rounded-lg bg-brand-50 p-3">
            <span className="text-sm font-semibold text-brand-800">{t.taxNet}</span>
            <span className="text-lg font-bold tabular-nums text-brand-800">
              {formatEUR(tax.net)}
            </span>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-ink-500">{t.taxNote}</p>
        </div>
      )}

      {/* Type-specific note */}
      {note && (
        <p className="rounded-xl border border-ink-200 bg-ink-50 p-4 text-sm text-ink-600">
          {note}
        </p>
      )}
    </div>
  );
}
