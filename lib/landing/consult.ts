import { buildWhatsAppUrl, CLINIC_WHATSAPP_NUMBER } from '@/lib/payment/config'

/** True when the treatment has a usable price (null/0/negative → "Consultar"). */
export function hasPrice(cents: number | null | undefined): boolean {
  return typeof cents === 'number' && Number.isFinite(cents) && cents > 0
}

export function consultMessage(treatmentName: string): string {
  return `Hola Lu, quería consultar el precio de ${treatmentName}.`
}

export function consultAriaLabel(treatmentName: string): string {
  return `Consultar precio de ${treatmentName} por WhatsApp (se abre en una pestaña nueva)`
}

/** wa.me link to the clinic with a prefilled message about the treatment. */
export function consultUrl(treatmentName: string): string {
  return buildWhatsAppUrl(consultMessage(treatmentName), CLINIC_WHATSAPP_NUMBER)
}
