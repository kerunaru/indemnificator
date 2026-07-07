/**
 * Bilingual (ES/EN) string dictionary for the severance calculator.
 *
 * Spanish is the default locale because this implements Spanish labour law.
 * Strings are kept in a plain, strongly-typed structured dictionary so we avoid a
 * heavy i18n dependency while still getting compile-time safety: every locale must
 * provide exactly the same keys (enforced by the `Record<Locale, Translation>` type).
 */

export type Locale = 'es' | 'en';

export interface Translation {
  // App shell
  appTitle: string;
  appSubtitle: string;
  languageLabel: string;
  langEs: string;
  langEn: string;

  // Form sections
  formTitle: string;
  startDateLabel: string;
  endDateLabel: string;
  endDateHint: string;

  // Salary
  salaryLegend: string;
  salaryModeAnnual: string;
  salaryModeMonthly: string;
  annualSalaryLabel: string;
  monthlySalaryLabel: string;
  paymentsPerYearLabel: string;
  payments12: string;
  payments14: string;
  derivedAnnualLabel: string;
  salaryGrossHint: string;

  // Annual bonuses
  bonusLegend: string;
  bonusHint: string;
  bonusItemLabel: string; // "{n}" replaced with the bonus number
  bonusAddButton: string;
  bonusRemoveLabel: string; // aria-label, "{n}" replaced with the bonus number
  bonusAverageLabel: string;
  effectiveAnnualLabel: string;

  // Termination type
  terminationLegend: string;
  typeImprocedente: string;
  typeImprocedenteDesc: string;
  typeObjetivo: string;
  typeObjetivoDesc: string;
  typeColectivo: string;
  typeColectivoDesc: string;
  typeDisciplinario: string;
  typeDisciplinarioDesc: string;
  typeFinContrato: string;
  typeFinContratoDesc: string;

  // Days-per-year overrides
  daysPerYearLegend: string;
  daysPerYearHint: string;
  daysPerYearLegalPrefix: string;
  regimeUnfairPreReform: string;
  regimeUnfairPostReform: string;
  regimeObjective: string;
  regimeCollective: string;
  regimeTemporaryEnd: string;

  // Accumulated-days cap overrides
  dayCapLegend: string;
  dayCapHint: string;
  capUnfairCombined: string;
  capUnfairAbsolute: string;
  capObjective: string;
  capCollective: string;

  // Validation
  errorMissingStart: string;
  errorMissingEnd: string;
  errorEndBeforeStart: string;
  errorSalary: string;
  errorBonus: string;
  errorDaysPerYear: string;
  errorDayCap: string;

  // Results
  resultTitle: string;
  resultEmpty: string;
  estimatedAmount: string;
  ruleUsedLabel: string;
  rule_improcedente: string;
  rule_objetivo: string;
  rule_colectivo: string;
  rule_disciplinario: string;
  rule_finContrato: string;

  breakdownTitle: string;
  dailySalary: string;
  serviceTime: string;
  yearsUnit: string;
  monthsUnit: string;
  daysPerYearApplied: string;
  daysAccrued: string;
  segmentPre: string;
  segmentPost: string;
  segmentObjetivo: string;
  segmentColectivo: string;
  segmentFinContrato: string;
  rawDaysTotal: string;
  cappedDaysTotal: string;
  daysUnit: string;
  customRateTag: string;
  customRateNotice: string;
  customCapNotice: string;

  // Cap explanations ({days} is replaced with the actual applied limit)
  cap_none: string;
  cap_combined: string;
  cap_preReformIsMax: string;
  cap_absolute: string;
  cap_objective: string;
  cap_collective: string;

  // Tax (IRPF)
  taxTitle: string;
  taxGross: string;
  taxExempt: string;
  taxIrregularReduction: string;
  taxableBaseLabel: string;
  taxWithheld: string;
  taxEffectiveRate: string;
  taxNet: string;
  taxNote: string;

  // Type-specific notes
  noteColectivo: string;
  noteDisciplinario: string;
  noteFinContrato: string;

  // Disclaimer
  disclaimerTitle: string;
  disclaimerBody: string;

  // Footer
  footerNote: string;
}

const es: Translation = {
  appTitle: 'Calculadora de indemnización por despido',
  appSubtitle: 'Estimación según el Estatuto de los Trabajadores (España)',
  languageLabel: 'Idioma',
  langEs: 'Español',
  langEn: 'English',

  formTitle: 'Datos del cálculo',
  startDateLabel: 'Fecha de inicio del contrato',
  endDateLabel: 'Fecha de extinción / despido',
  endDateHint: 'Por defecto, hoy.',

  salaryLegend: 'Salario bruto',
  salaryModeAnnual: 'Salario anual',
  salaryModeMonthly: 'Salario mensual',
  annualSalaryLabel: 'Salario bruto anual (€)',
  monthlySalaryLabel: 'Salario bruto mensual (€)',
  paymentsPerYearLabel: 'Pagas al año',
  payments12: '12 pagas',
  payments14: '14 pagas',
  derivedAnnualLabel: 'Salario anual calculado',
  salaryGrossHint:
    'Indica siempre el salario BRUTO. Si lo introduces por mes, el anual se calcula como mensual × número de pagas.',

  bonusLegend: 'Bonus anuales (opcional)',
  bonusHint:
    'Añade tantos bonus anuales como hayas recibido. Se calculará su media y se sumará al salario anual usado en el cálculo.',
  bonusItemLabel: 'Bonus {n} (€)',
  bonusAddButton: 'Añadir bonus',
  bonusRemoveLabel: 'Eliminar bonus {n}',
  bonusAverageLabel: 'Media de bonus',
  effectiveAnnualLabel: 'Salario anual efectivo',

  terminationLegend: 'Tipo de extinción',
  typeImprocedente: 'Despido improcedente',
  typeImprocedenteDesc: 'Despido sin causa justificada o no acreditada.',
  typeObjetivo: 'Despido objetivo (procedente)',
  typeObjetivoDesc: 'Causas económicas, técnicas, organizativas o de producción.',
  typeColectivo: 'Despido colectivo (ERE)',
  typeColectivoDesc: 'Extinción colectiva por causas económicas, técnicas, organizativas o de producción.',
  typeDisciplinario: 'Despido disciplinario (procedente)',
  typeDisciplinarioDesc: 'Incumplimiento grave y culpable del trabajador.',
  typeFinContrato: 'Fin de contrato temporal',
  typeFinContratoDesc: 'Finalización de un contrato de duración determinada.',

  daysPerYearLegend: 'Días por año trabajado',
  daysPerYearHint:
    'Opcional. Si lo dejas en blanco, se aplican los días que marca la ley. Modifícalo solo si tu convenio o sentencia establece otra cuantía.',
  daysPerYearLegalPrefix: 'Ley:',
  regimeUnfairPreReform: 'Días/año hasta el 11/02/2012',
  regimeUnfairPostReform: 'Días/año desde el 12/02/2012',
  regimeObjective: 'Días/año',
  regimeCollective: 'Días/año',
  regimeTemporaryEnd: 'Días/año',

  dayCapLegend: 'Límite de días acumulados',
  dayCapHint:
    'Opcional. Si lo dejas en blanco, se aplican los topes legales. El límite acota el total de días indemnizables.',
  capUnfairCombined: 'Tope combinado (días)',
  capUnfairAbsolute: 'Tope absoluto (días)',
  capObjective: 'Tope (días)',
  capCollective: 'Tope (días)',

  errorMissingStart: 'Indica la fecha de inicio.',
  errorMissingEnd: 'Indica la fecha de extinción.',
  errorEndBeforeStart: 'La fecha de extinción no puede ser anterior a la de inicio.',
  errorSalary: 'Introduce un salario válido mayor que cero.',
  errorBonus: 'Introduce un importe de bonus válido (0 o mayor).',
  errorDaysPerYear: 'Introduce un número de días válido (0 o mayor).',
  errorDayCap: 'Introduce un límite de días válido (0 o mayor).',

  resultTitle: 'Resultado',
  resultEmpty: 'Completa los datos del formulario para ver la estimación.',
  estimatedAmount: 'Indemnización estimada',
  ruleUsedLabel: 'Regla aplicada',
  rule_improcedente:
    'Despido improcedente: 45 días/año hasta el 11/02/2012 y 33 días/año desde el 12/02/2012.',
  rule_objetivo: 'Despido objetivo: 20 días por año trabajado, con un máximo de 360 días.',
  rule_colectivo:
    'Despido colectivo (ERE): 20 días por año trabajado, con un máximo de 360 días (mínimo legal; suele mejorarse por acuerdo).',
  rule_disciplinario: 'Despido disciplinario procedente: sin indemnización.',
  rule_finContrato: 'Fin de contrato temporal: 12 días por año trabajado.',

  breakdownTitle: 'Desglose del cálculo',
  dailySalary: 'Salario diario (anual ÷ 365)',
  serviceTime: 'Antigüedad',
  yearsUnit: 'años',
  monthsUnit: 'meses',
  daysPerYearApplied: 'Días por año aplicados',
  daysAccrued: 'Días devengados',
  segmentPre: 'Periodo hasta el 11/02/2012',
  segmentPost: 'Periodo desde el 12/02/2012',
  segmentObjetivo: 'Indemnización',
  segmentColectivo: 'Indemnización',
  segmentFinContrato: 'Indemnización',
  rawDaysTotal: 'Días totales (antes de límites)',
  cappedDaysTotal: 'Días aplicados (tras límites)',
  daysUnit: 'días',
  customRateTag: '(personalizado)',
  customRateNotice:
    'Se ha aplicado un valor de días/año personalizado en lugar del establecido por la ley.',
  customCapNotice:
    'Se ha aplicado un límite de días acumulados personalizado en lugar del establecido por la ley.',

  cap_none: 'No se ha aplicado ningún límite.',
  cap_combined: 'Se ha aplicado el límite de {days} días al total combinado.',
  cap_preReformIsMax:
    'Los días anteriores a 2012 ya superan el límite combinado, por lo que esa cifra es el máximo (no se suma el periodo posterior).',
  cap_absolute: 'Se ha aplicado el tope absoluto de {days} días.',
  cap_objective: 'Se ha aplicado el límite de {days} días.',
  cap_collective: 'Se ha aplicado el límite de {days} días.',

  taxTitle: 'IRPF (retención estimada)',
  taxGross: 'Indemnización bruta',
  taxExempt: 'Exento de IRPF',
  taxIrregularReduction: 'Reducción 30% (renta irregular)',
  taxableBaseLabel: 'Base imponible',
  taxWithheld: 'IRPF estimado',
  taxEffectiveRate: 'tipo efectivo',
  taxNet: 'Indemnización neta',
  taxNote:
    'Estimación orientativa. La indemnización legal está exenta hasta 180.000 €; solo tributa el exceso. El IRPF real depende de tus ingresos anuales totales y de tu comunidad autónoma — aquí se aplica la escala general estatal a la parte sujeta.',

  noteColectivo:
    'En un ERE, los 20 días/año son el mínimo legal. Es habitual que el importe se mejore en el periodo de consultas; si tu acuerdo fija otra cuantía, indícala en «Días por año trabajado». A efectos de IRPF está exenta la parte que no supere la indemnización por despido improcedente (33/45 días/año); el exceso pactado tributa, igual que cualquier cuantía por encima de 180.000 €.',
  noteDisciplinario:
    'Un despido disciplinario procedente no genera indemnización. Si posteriormente se declarara improcedente, se aplicaría el cálculo de 33/45 días por año.',
  noteFinContrato:
    'Se aplican 12 días/año a los contratos temporales desde 2015. Algunos contratos (interinidad, formativos) están exentos o tienen reglas distintas.',

  disclaimerTitle: 'Aviso legal',
  disclaimerBody:
    'Esta herramienta ofrece una estimación informativa y NO constituye asesoramiento legal. NO incluye el finiquito (salario pendiente, vacaciones no disfrutadas, parte proporcional de pagas extra), sino únicamente la indemnización. Para tu caso concreto, consulta con un profesional.',

  footerNote:
    'Cálculos basados en el Estatuto de los Trabajadores y la Disposición transitoria 11ª (reforma laboral de 2012).',
};

const en: Translation = {
  appTitle: 'Severance pay calculator',
  appSubtitle: 'Estimate under the Spanish Workers’ Statute (Estatuto de los Trabajadores)',
  languageLabel: 'Language',
  langEs: 'Español',
  langEn: 'English',

  formTitle: 'Calculation details',
  startDateLabel: 'Employment start date',
  endDateLabel: 'Termination / dismissal date',
  endDateHint: 'Defaults to today.',

  salaryLegend: 'Gross salary',
  salaryModeAnnual: 'Annual salary',
  salaryModeMonthly: 'Monthly salary',
  annualSalaryLabel: 'Gross annual salary (€)',
  monthlySalaryLabel: 'Gross monthly salary (€)',
  paymentsPerYearLabel: 'Payments per year',
  payments12: '12 payments',
  payments14: '14 payments',
  derivedAnnualLabel: 'Derived annual salary',
  salaryGrossHint:
    'Always enter the GROSS salary. If you enter it per month, the annual figure is monthly × number of payments.',

  bonusLegend: 'Annual bonuses (optional)',
  bonusHint:
    'Add as many annual bonuses as you received. Their average is added to the annual salary used in the calculation.',
  bonusItemLabel: 'Bonus {n} (€)',
  bonusAddButton: 'Add bonus',
  bonusRemoveLabel: 'Remove bonus {n}',
  bonusAverageLabel: 'Average bonus',
  effectiveAnnualLabel: 'Effective annual salary',

  terminationLegend: 'Termination type',
  typeImprocedente: 'Unfair dismissal (improcedente)',
  typeImprocedenteDesc: 'Dismissal without justified or proven cause.',
  typeObjetivo: 'Objective dismissal (justified)',
  typeObjetivoDesc: 'Economic, technical, organisational or production grounds.',
  typeColectivo: 'Collective dismissal (ERE)',
  typeColectivoDesc: 'Collective termination on economic, technical, organisational or production grounds.',
  typeDisciplinario: 'Disciplinary dismissal (justified)',
  typeDisciplinarioDesc: 'Serious and culpable breach by the employee.',
  typeFinContrato: 'End of fixed-term contract',
  typeFinContratoDesc: 'Completion of a fixed-duration contract.',

  daysPerYearLegend: 'Days per year worked',
  daysPerYearHint:
    'Optional. Leave blank to apply the days set by law. Change it only if your collective agreement or a court ruling sets a different amount.',
  daysPerYearLegalPrefix: 'Law:',
  regimeUnfairPreReform: 'Days/year up to 11 Feb 2012',
  regimeUnfairPostReform: 'Days/year from 12 Feb 2012',
  regimeObjective: 'Days/year',
  regimeCollective: 'Days/year',
  regimeTemporaryEnd: 'Days/year',

  dayCapLegend: 'Accumulated-days limit',
  dayCapHint:
    'Optional. Leave blank to apply the statutory caps. The limit bounds the total number of severance days.',
  capUnfairCombined: 'Combined cap (days)',
  capUnfairAbsolute: 'Absolute ceiling (days)',
  capObjective: 'Cap (days)',
  capCollective: 'Cap (days)',

  errorMissingStart: 'Please enter the start date.',
  errorMissingEnd: 'Please enter the termination date.',
  errorEndBeforeStart: 'The termination date cannot be before the start date.',
  errorSalary: 'Please enter a valid salary greater than zero.',
  errorBonus: 'Enter a valid bonus amount (0 or more).',
  errorDaysPerYear: 'Enter a valid number of days (0 or more).',
  errorDayCap: 'Enter a valid day limit (0 or more).',

  resultTitle: 'Result',
  resultEmpty: 'Fill in the form to see the estimate.',
  estimatedAmount: 'Estimated severance',
  ruleUsedLabel: 'Rule applied',
  rule_improcedente:
    'Unfair dismissal: 45 days/year up to 11 Feb 2012 and 33 days/year from 12 Feb 2012.',
  rule_objetivo: 'Objective dismissal: 20 days per year worked, capped at 360 days.',
  rule_colectivo:
    'Collective dismissal (ERE): 20 days per year worked, capped at 360 days (statutory minimum; usually improved by agreement).',
  rule_disciplinario: 'Justified disciplinary dismissal: no severance.',
  rule_finContrato: 'End of fixed-term contract: 12 days per year worked.',

  breakdownTitle: 'Calculation breakdown',
  dailySalary: 'Daily salary (annual ÷ 365)',
  serviceTime: 'Length of service',
  yearsUnit: 'years',
  monthsUnit: 'months',
  daysPerYearApplied: 'Days per year applied',
  daysAccrued: 'Days accrued',
  segmentPre: 'Period up to 11 Feb 2012',
  segmentPost: 'Period from 12 Feb 2012',
  segmentObjetivo: 'Severance',
  segmentColectivo: 'Severance',
  segmentFinContrato: 'Severance',
  rawDaysTotal: 'Total days (before caps)',
  cappedDaysTotal: 'Days applied (after caps)',
  daysUnit: 'days',
  customRateTag: '(custom)',
  customRateNotice:
    'A custom days-per-year value was applied instead of the statutory one.',
  customCapNotice:
    'A custom accumulated-days limit was applied instead of the statutory one.',

  cap_none: 'No cap was applied.',
  cap_combined: 'The {days}-day cap was applied to the combined total.',
  cap_preReformIsMax:
    'The pre-2012 days already exceed the combined cap, so that figure is the maximum (the post-2012 period is not added).',
  cap_absolute: 'The absolute ceiling of {days} days was applied.',
  cap_objective: 'The {days}-day cap was applied.',
  cap_collective: 'The {days}-day cap was applied.',

  taxTitle: 'Income tax (estimated IRPF)',
  taxGross: 'Gross severance',
  taxExempt: 'IRPF-exempt',
  taxIrregularReduction: '30% reduction (irregular income)',
  taxableBaseLabel: 'Taxable base',
  taxWithheld: 'Estimated IRPF',
  taxEffectiveRate: 'effective rate',
  taxNet: 'Net severance',
  taxNote:
    'Rough estimate. Statutory severance is exempt up to €180,000; only the excess is taxed. Actual IRPF depends on your total annual income and autonomous community — the general national scale is applied to the taxable part here.',

  noteColectivo:
    'In an ERE, 20 days/year is the statutory minimum. The amount is often improved during the consultation period; if your agreement sets a different figure, enter it under “Days per year worked”. For IRPF, the part up to the unfair-dismissal severance (33/45 days/year) is exempt; the negotiated excess is taxed, as is any amount above €180,000.',
  noteDisciplinario:
    'A justified disciplinary dismissal carries no severance. If it is later ruled unfair, the 33/45 days-per-year calculation would apply instead.',
  noteFinContrato:
    '12 days/year applies to fixed-term contracts from 2015 onward. Some contracts (interinidad, training) are exempt or follow different rules.',

  disclaimerTitle: 'Legal disclaimer',
  disclaimerBody:
    'This tool provides an informational estimate and is NOT legal advice. It does NOT include the finiquito (outstanding salary, unused holidays, the prorated part of extra payments) — only the indemnización. For your specific case, consult a professional.',

  footerNote:
    'Calculations based on the Workers’ Statute and Transitional Provision 11 (2012 labour reform).',
};

export const translations: Record<Locale, Translation> = { es, en };

export const DEFAULT_LOCALE: Locale = 'es';
