import { z } from 'zod';
import './zod-messages';
import { dateStringSchema, timeStringSchema } from './common';

export const createAvailabilitySchema = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6).optional(),
    specificDate: dateStringSchema.optional(),
    startTime: timeStringSchema,
    endTime: timeStringSchema,
    type: z.enum(['regular', 'break', 'blocked']),
    label: z.string().optional(),
    isAvailable: z.boolean().optional(),
  })
  .refine(
    (data) => data.dayOfWeek !== undefined || data.specificDate !== undefined,
    {
      message: 'Se requiere dayOfWeek o specificDate',
      path: ['dayOfWeek'],
    },
  );

export const updateAvailabilitySchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6).optional(),
  specificDate: dateStringSchema.optional(),
  startTime: timeStringSchema.optional(),
  endTime: timeStringSchema.optional(),
  type: z.enum(['regular', 'break', 'blocked']).optional(),
  label: z.string().optional(),
  isAvailable: z.boolean().optional(),
});

// ─── PUT /api/availability/day ──────────────────────────────────────────────
export const dayIntervalSchema = z
  .object({
    startTime: timeStringSchema,
    endTime: timeStringSchema,
    type: z.enum(['regular', 'break', 'blocked']),
    label: z.string().optional(),
  })
  .refine((i) => i.startTime < i.endTime, {
    message: 'La hora de inicio debe ser anterior a la hora de fin',
    path: ['endTime'],
  });

export const replaceDaySchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  intervals: z.array(dayIntervalSchema),
});

export type ReplaceDayInput = z.infer<typeof replaceDaySchema>;

// ─── PUT /api/availability/dates ────────────────────────────────────────────
export const MAX_DATES_PER_REQUEST = 90;

function localTodayString(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function isRealCalendarDate(value: string): boolean {
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export const replaceDatesSchema = z.object({
  dates: z
    .array(dateStringSchema)
    .min(1, 'Seleccioná al menos una fecha')
    .max(MAX_DATES_PER_REQUEST, `Podés modificar hasta ${MAX_DATES_PER_REQUEST} fechas a la vez`)
    .superRefine((dates, ctx) => {
      if (!dates.every(isRealCalendarDate)) {
        ctx.addIssue({ code: 'custom', message: 'Fecha inválida' });
        return;
      }
      if (new Set(dates).size !== dates.length) {
        ctx.addIssue({ code: 'custom', message: 'Las fechas no pueden repetirse' });
        return;
      }
      const today = localTodayString();
      if (dates.some((d) => d < today)) {
        ctx.addIssue({ code: 'custom', message: 'No se pueden modificar fechas pasadas' });
      }
    }),
  intervals: z.array(dayIntervalSchema),
});

export type ReplaceDatesInput = z.infer<typeof replaceDatesSchema>;
