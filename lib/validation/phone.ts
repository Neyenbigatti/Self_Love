export const PHONE_REQUIRED_MESSAGE = 'El teléfono es obligatorio'
export const PHONE_INVALID_MESSAGE =
  'Ingresá un teléfono válido con código de país (ej. +54 9 11 1234-5678)'

/**
 * Normalizes an international phone number to "+<digits>" (E.164 length).
 * Requires a leading "+" and country code; spaces, dashes, dots and
 * parentheses are accepted as separators. Returns null if invalid.
 */
export function normalizePhone(input: string): string | null {
  const value = input.trim()
  if (!value.startsWith('+')) return null
  if (!/^\+[\d\s\-.()]+$/.test(value)) return null
  const digits = value.slice(1).replace(/[\s\-.()]/g, '')
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null
  return `+${digits}`
}
