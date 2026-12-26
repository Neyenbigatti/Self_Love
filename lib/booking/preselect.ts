/** Pure helpers for preselecting a booking slot from the query string. */

export interface BookingSelection {
  treatmentId: string
  date: string
  time: string
}

export const SLOT_TAKEN_MESSAGE = 'Ese horario ya no está disponible, elegí otro'

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

/** Valid treatmentId/date/time or null (invalid or partial params are ignored). */
export function parseBookingQuery(params: URLSearchParams | null | undefined): BookingSelection | null {
  if (!params) return null
  const treatmentId = params.get('treatmentId')
  const date = params.get('date')
  const time = params.get('time')
  if (!treatmentId || !date || !time) return null
  if (!ID_RE.test(treatmentId) || !TIME_RE.test(time)) return null
  const m = DATE_RE.exec(date)
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const dt = new Date(Date.UTC(y, mo - 1, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null
  return { treatmentId, date, time }
}

export function findTreatment<T extends { id: string }>(treatments: T[], id: string): T | undefined {
  return treatments.find((t) => t.id === id)
}

/** True only when `time` is listed and available in the /api/availability/slots result. */
export function isSlotFree(slots: { time: string; available: boolean }[] | undefined, time: string): boolean {
  return !!slots?.some((s) => s.time === time && s.available)
}
