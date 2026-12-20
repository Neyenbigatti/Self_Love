import { format, parse } from 'date-fns'
import { es } from 'date-fns/locale'
import type { DayAppointment } from './day-cards'
import { normalizeArPhoneForWhatsApp } from '@/lib/phone'
import { buildWhatsAppUrl } from '@/lib/payment/config'

export interface AppointmentDetail {
  patientName: string
  treatment: string | null
  /** e.g. "lunes 22 de diciembre" */
  dateLabel: string
  /** "HH:mm – HH:mm" */
  timeRange: string
  duration: string
  status: string | null
  statusLabel: string | null
  notes: string | null
  /** Phone as stored (trimmed), null when missing/blank */
  patientPhone: string | null
  /** wa.me link to the patient, null when no phone or it cannot be normalized */
  whatsappUrl: string | null
}

const STATUS_LABELS: Record<string, string> = {
  confirmed: 'Confirmado',
  pending: 'Pendiente',
  completed: 'Completado',
  cancelled: 'Cancelado',
}

function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

function hhmm(time: string): string {
  const [h, m] = time.split(':')
  return `${h.padStart(2, '0')}:${m.padStart(2, '0')}`
}

export function statusLabel(status?: string | null): string | null {
  if (!status) return null
  return STATUS_LABELS[status] ?? status
}

export function formatDuration(start: string, end: string): string {
  const total = Math.max(0, toMinutes(end) - toMinutes(start))
  const h = Math.floor(total / 60)
  const m = total % 60
  if (h === 0) return `${m} min`
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}

export function buildAppointmentDetail(apt: DayAppointment): AppointmentDetail {
  const patientPhone = apt.patientPhone?.trim() || null
  const waNumber = normalizeArPhoneForWhatsApp(patientPhone)
  const firstName = apt.patientName.trim().split(/\s+/)[0]
  const date = parse(apt.date, 'yyyy-MM-dd', new Date())
  return {
    patientName: apt.patientName,
    treatment: apt.treatmentType?.trim() || null,
    dateLabel: format(date, "EEEE d 'de' MMMM", { locale: es }),
    timeRange: `${hhmm(apt.startTime)} – ${hhmm(apt.endTime)}`,
    duration: formatDuration(apt.startTime, apt.endTime),
    status: apt.status ?? null,
    statusLabel: statusLabel(apt.status),
    notes: apt.notes?.trim() || null,
    patientPhone,
    whatsappUrl: waNumber ? buildWhatsAppUrl(firstName ? `Hola ${firstName}!` : '', waNumber) : null,
  }
}
