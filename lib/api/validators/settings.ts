import { z } from 'zod';
import './zod-messages';

export const updateDepositSchema = z.object({
  amount: z
    .number('El monto debe ser un número entero')
    .int('El monto debe ser un número entero')
    .positive('El monto debe ser mayor a 0')
    .max(100_000_000, 'El monto es demasiado alto'),
});

// ─── Payment accounts + WhatsApp ──────────────────────────────────────────────

const NO_CONTACT = 'Cada cuenta necesita un alias o un CBU/CVU';

export const paymentAccountSchema = z
  .object({
    entity: z
      .string('La entidad es obligatoria')
      .trim()
      .min(1, 'La entidad es obligatoria')
      .max(60, 'La entidad es demasiado larga'),
    holder: z
      .string('El titular es obligatorio')
      .trim()
      .min(1, 'El titular es obligatorio')
      .max(100, 'El titular es demasiado largo'),
    alias: z.string('El alias no es válido').trim().optional().nullable(),
    cbu: z.string('El CBU/CVU no es válido').trim().optional().nullable(),
  })
  .superRefine((acc, ctx) => {
    const alias = acc.alias ?? '';
    const cbu = acc.cbu ?? '';
    if (!alias && !cbu) {
      ctx.addIssue({ code: 'custom', message: NO_CONTACT, path: ['alias'] });
    }
    if (alias) {
      if (alias.length < 6 || alias.length > 20) {
        ctx.addIssue({ code: 'custom', message: 'El alias debe tener entre 6 y 20 caracteres', path: ['alias'] });
      } else if (!/^[A-Za-z0-9.-]+$/.test(alias)) {
        ctx.addIssue({
          code: 'custom',
          message: 'El alias solo puede tener letras, números, puntos y guiones',
          path: ['alias'],
        });
      }
    }
    if (cbu && !/^\d{22}$/.test(cbu)) {
      ctx.addIssue({ code: 'custom', message: 'El CBU/CVU debe tener exactamente 22 dígitos', path: ['cbu'] });
    }
  })
  .transform((acc) => ({
    entity: acc.entity,
    holder: acc.holder,
    ...(acc.alias ? { alias: acc.alias } : {}),
    ...(acc.cbu ? { cbu: acc.cbu } : {}),
  }));

export const paymentAccountsSchema = z
  .array(paymentAccountSchema, 'Debe haber al menos una cuenta')
  .min(1, 'Debe haber al menos una cuenta')
  .max(10, 'Hay demasiadas cuentas');

const WHATSAPP_MSG = 'El WhatsApp debe tener solo números (10 a 15 dígitos)';

/** Accepts spaces, dashes and a leading "+"; yields digits only. */
export const whatsappNumberSchema = z
  .string(WHATSAPP_MSG)
  .transform((s) => s.trim().replace(/^\+/, '').replace(/[\s-]/g, ''))
  .refine((s) => /^\d{10,15}$/.test(s), WHATSAPP_MSG);

export const updatePaymentSettingsSchema = z.object({
  accounts: paymentAccountsSchema,
  whatsappNumber: whatsappNumberSchema,
});
