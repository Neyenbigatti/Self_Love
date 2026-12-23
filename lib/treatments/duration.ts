export const MIN_DURATION_MINUTES = 5;

export const DURATION_MIN_MESSAGE = `La duración mínima es de ${MIN_DURATION_MINUTES} minutos`;

/** Returns the Spanish error for an invalid duration input, or null when valid. */
export function durationError(value: string): string | null {
  if (!value.trim() || isNaN(Number(value))) {
    return 'La duración debe ser un número positivo';
  }
  const n = Number(value);
  if (!Number.isInteger(n)) return 'La duración debe ser un número entero de minutos';
  if (n < MIN_DURATION_MINUTES) return DURATION_MIN_MESSAGE;
  return null;
}
