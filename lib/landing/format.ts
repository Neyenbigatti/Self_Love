/** Pure formatters for the public landing (no DB, no React). */

/** treatment_types.price is stored in cents. Returns null when there is no usable price. */
export function formatPriceArs(cents: number | null | undefined): string | null {
  if (cents === null || cents === undefined || !Number.isFinite(cents) || cents <= 0) return null;
  const pesos = cents / 100;
  const whole = Number.isInteger(pesos);
  const n = new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
    useGrouping: true,
  }).format(pesos);
  return `$${n}`;
}

/** Price label for display: formatted ARS, or "Consultar" when null/0. */
export function priceLabel(cents: number | null | undefined): string {
  return formatPriceArs(cents) ?? 'Consultar';
}

/** "45 min", "1 h", "1 h 30 min". */
export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '';
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}
