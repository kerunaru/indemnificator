/**
 * Locale-aware formatting helpers. Amounts are always formatted in EUR using the
 * es-ES convention (thousands with '.', decimals with ',') as requested, regardless
 * of the UI language, since this is a Spanish-law tool dealing in euros.
 */

const eurFormatter = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numberFormatter = new Intl.NumberFormat('es-ES', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** Format a EUR amount, e.g. 16500 → "16.500,00 €". */
export function formatEUR(amount: number): string {
  return eurFormatter.format(amount);
}

/** Format a plain number with up to 2 decimals in es-ES, e.g. 82.1917 → "82,19". */
export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

/** Today's date as an ISO `yyyy-mm-dd` string, suitable for an <input type="date">. */
export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Parse a `yyyy-mm-dd` string (from <input type="date">) into a UTC Date.
 * Returns null for empty/invalid input. Using UTC avoids off-by-one issues caused
 * by the local timezone when only the calendar date matters.
 */
export function parseIsoDate(value: string): Date | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  // Guard against rollovers like 2023-02-31.
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}
