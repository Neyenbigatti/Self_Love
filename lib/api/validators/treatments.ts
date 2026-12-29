import { z } from 'zod';
import './zod-messages';

export const createTreatmentSchema = z.object({
  name: z.string().min(1, 'El nombre es obligatorio'),
  duration: z.number().int().positive('La duración debe ser un número positivo'),
  description: z.string().optional(),
  price: z.number().int().nonnegative('El precio no puede ser negativo').optional(),
  isActive: z.boolean().optional().default(true),
  category: z.string().optional(),
  sortOrder: z.number().int().nonnegative().optional(),
});

export const updateTreatmentSchema = z.object({
  name: z.string().min(1, 'El nombre es obligatorio').optional(),
  duration: z.number().int().positive('La duración debe ser un número positivo').optional(),
  description: z.string().optional(),
  // null clears the stored price (shown as "Consultar")
  price: z.number().int().nonnegative('El precio no puede ser negativo').nullable().optional(),
  isActive: z.boolean().optional(),
  category: z.string().optional(),
  sortOrder: z.number().int().nonnegative().optional(),
});
