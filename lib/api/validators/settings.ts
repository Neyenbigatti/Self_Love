import { z } from 'zod';
import './zod-messages';

export const updateDepositSchema = z.object({
  amount: z
    .number('El monto debe ser un número entero')
    .int('El monto debe ser un número entero')
    .positive('El monto debe ser mayor a 0')
    .max(100_000_000, 'El monto es demasiado alto'),
});
