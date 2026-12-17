/**
 * Payment (seña) configuration and pure helpers.
 * Public data (not private): shown to patients so they can transfer the deposit.
 */

export const DEFAULT_DEPOSIT_AMOUNT = 17000;

export const CLINIC_WHATSAPP_NUMBER = '5492473560625';

/** A transfer destination shown to patients. At least one of alias / cbu is set. */
export interface PaymentAccount {
  entity: string;
  holder: string;
  alias?: string;
  cbu?: string;
}

/** Defaults used when the professional has not saved any accounts (settings table). */
export const DEFAULT_PAYMENT_ACCOUNTS: readonly PaymentAccount[] = [
  { entity: 'Mercado Pago', holder: 'Lucía Belen Uncal', alias: 'lu.tec.cosmetologa' },
  { entity: 'Banco Provincia', holder: 'Lucía Belen Uncal', cbu: '0140318103654458996487' },
];

export const DEFAULT_WHATSAPP_NUMBER = CLINIC_WHATSAPP_NUMBER;

/** @deprecated Hardcoded defaults; UI should read accounts from /api/settings/payment. */
export const PAYMENT_ACCOUNT = {
  holder: 'Lucía Belen Uncal',
  alias: { value: 'lu.tec.cosmetologa', institution: 'MercadoPago' },
  cbu: { value: '0140318103654458996487', institution: 'Banco Provincia' },
} as const;

/** 17000 -> "$17.000" (es-AR thousands separator, no decimals). */
export function formatARS(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const digits = String(Math.round(Math.abs(amount)));
  return `${sign}$${digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

/** wa.me link to the clinic with a prefilled, URL-encoded message. */
export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${CLINIC_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export function buildReceiptMessage(params: {
  patientName: string;
  date: string;
  time: string;
  treatment: string;
}): string {
  const { patientName, date, time, treatment } = params;
  return `Hola, soy ${patientName}. Te envío el comprobante de la seña del turno del ${date} a las ${time} (${treatment}).`;
}
