import { z } from 'zod';
import './zod-messages';
import { dateStringSchema } from './common';

// ─── Create ────────────────────────────────────────────────────────────────────

export const createClinicalNoteSchema = z.object({
  date: dateStringSchema,
  content: z.string().min(1, 'El contenido es obligatorio'),
});

// ─── Update ─────────────────────────────────────────────────────────────────────
// All fields optional — PATCH semantics.

export const updateClinicalNoteSchema = z.object({
  date: dateStringSchema.optional(),
  content: z.string().min(1, 'El contenido es obligatorio').optional(),
});
