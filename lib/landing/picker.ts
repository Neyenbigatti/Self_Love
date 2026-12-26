/** Pure helpers for the landing booking picker (no DOM, no fetch). */

export interface PickerDay {
  /** ISO date (yyyy-mm-dd) */
  date: string
  weekday: string
  dayLabel: string
  longLabel: string
  times: string[]
}

/** Shape returned by GET /api/public/slots (days with free times only). */
export interface PublicSlotsDay {
  date: string
  times: string[]
}

export const pickerEmptyMessage =
  'No hay horarios libres en los próximos días — escribinos por WhatsApp'

const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]

/** Group API days into picker days with Spanish labels; drops invalid/empty days. */
export function toPickerDays(days: PublicSlotsDay[]): PickerDay[] {
  const out: PickerDay[] = []
  for (const d of days) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d.date)
    if (!m || d.times.length === 0) continue
    const [y, mo, da] = [Number(m[1]), Number(m[2]), Number(m[3])]
    const dt = new Date(Date.UTC(y, mo - 1, da))
    if (dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== da) continue
    const weekday = WEEKDAYS[dt.getUTCDay()]
    const month = MONTHS[mo - 1]
    out.push({
      date: d.date,
      weekday: weekday.slice(0, 3),
      dayLabel: `${da} ${month.slice(0, 3)}`,
      longLabel: `${weekday} ${da} de ${month}`,
      times: d.times,
    })
  }
  return out
}

/** Login URL that returns to the booking flow with the chosen slot. */
export function buildBookHref(sel: { treatmentId: string; date: string; time: string }): string {
  const inner = `/patient/book?${new URLSearchParams({
    treatmentId: sel.treatmentId,
    date: sel.date,
    time: sel.time,
  }).toString()}`
  return `/login?redirect=${encodeURIComponent(inner)}`
}
