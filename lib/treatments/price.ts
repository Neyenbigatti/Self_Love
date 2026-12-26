export const PRICE_NEGATIVE_MESSAGE = 'El precio no puede ser negativo';

/** Returns the Spanish error for an invalid price input, or null when valid (empty is allowed). */
export function priceError(value: string): string | null {
  if (!value.trim()) return null;
  const n = Number(value);
  if (!isNaN(n) && n < 0) return PRICE_NEGATIVE_MESSAGE;
  return null;
}
