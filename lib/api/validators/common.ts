import { z } from 'zod';
import './zod-messages';
import { NextResponse } from 'next/server';
import { badRequest } from '../errors';

// ─── Shared schemas ────────────────────────────────────────────────────────────

/** True if `value` is YYYY-MM-DD and a real calendar date (no JS normalization). */
export function isRealCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

export const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato YYYY-MM-DD')
  .refine(isRealCalendarDate, 'Fecha inexistente');

export const timeStringSchema = z.string().regex(
  /^([01]\d|2[0-3]):[0-5]\d$/,
  'Formato HH:mm',
);

export const uuidSchema = z.string().min(1, 'Requerido');

// ─── Validate wrapper ──────────────────────────────────────────────────────────

type ValidateError = { response: NextResponse };
type ValidateSuccess<T> = { data: T };
type ValidateResult<T> = ValidateSuccess<T> | ValidateError;

/**
 * Safely parse `data` against `schema`.
 *
 * Usage:
 *   const parsed = validate(createAppointmentSchema, body);
 *   if ('response' in parsed) return parsed.response; // 400
 *   const { data } = parsed; // typed
 */
export function validate<T>(
  schema: z.ZodSchema<T>,
  data: unknown,
): ValidateResult<T> {
  const result = schema.safeParse(data);

  if (!result.success) {
    const messages = result.error.issues
      .map((issue) => issue.message)
      .join(', ');
    return { response: badRequest(messages) };
  }

  return { data: result.data };
}
