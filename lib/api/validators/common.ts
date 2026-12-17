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

type Issue = {
  code: string;
  path: PropertyKey[];
  message: string;
  origin?: string;
  expected?: string;
};

// zod 4 reports a fractional value on `.int()` as invalid_type (expected 'int'); in zod 3 that was
// a non-aborting integer check, so the range checks still ran and reported.
const isTypeError = (i: Issue) => i.code === 'invalid_type' && i.expected !== 'int';

/**
 * Align zod 4's issue list with what zod 3 reported (same messages reach API clients):
 *  - a wrong-typed value only yields its type error; zod 4 also ran length/format checks
 *    on it (e.g. `[]` sent to `z.string().min(1)`);
 *  - an integer outside the safe range that also violates an explicit range check
 *    (zod 3 had no safe-range check) only reports the explicit range message.
 * Everything else keeps its original order.
 */
function zod3Issues(issues: readonly Issue[]): Issue[] {
  const key = (i: Issue) => JSON.stringify(i.path.map(String));
  const typeErrorPaths = new Set(issues.filter(isTypeError).map(key));
  const rangeKey = (i: Issue) => key(i) + i.code;
  const explicitRange = new Set(
    issues.filter((i) => (i.code === 'too_big' || i.code === 'too_small') && i.origin !== 'int').map(rangeKey),
  );
  return issues.filter((i) => {
    if (!isTypeError(i) && typeErrorPaths.has(key(i))) return false;
    if ((i.code === 'too_big' || i.code === 'too_small') && i.origin === 'int' && explicitRange.has(rangeKey(i))) return false;
    return true;
  });
}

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
    const messages = zod3Issues(result.error.issues)
      .map((issue) => issue.message)
      .join(', ');
    return { response: badRequest(messages) };
  }

  return { data: result.data };
}
