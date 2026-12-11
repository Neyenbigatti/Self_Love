import { z } from 'zod';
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
