/**
 * Payment (seña) configuration and pure helpers.
 * Public data (not private): shown to patients so they can transfer the deposit.
 */

export const DEFAULT_DEPOSIT_AMOUNT = 17000;

export const CLINIC_WHATSAPP_NUMBER = '5492473560625';

export const PAYMENT_ACCOUNT = {
  holder: 'Lucía Belen Uncal',
  alias: { value: 'lucia.belen.uncal', institution: 'MercadoPago' },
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
