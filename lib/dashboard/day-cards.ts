export interface DayRule {
  dayOfWeek: number | null
  /** 'yyyy-MM-dd' for date-specific exceptions; null/undefined for weekly rules */
  specificDate?: string | null
  startTime: string
  endTime: string
  type: string
  label: string | null
}

export interface DayAppointment {
  date: string
  startTime: string
  endTime: string
  patientName: string
  status?: string
  id?: string
  treatmentType?: string | null
  notes?: string | null
  /** Only present when the requester is the professional */
  patientPhone?: string | null
}

export interface DayCard {
  id: string
  /** Real range, "HH:mm – HH:mm" */
  time: string
  title: string
  type: 'appointment' | 'break' | 'blocked'
  /** Source appointment (only for type 'appointment'), used by the detail modal */
  appointment?: DayAppointment
}

function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

function hhmm(time: string): string {
  const [h, m] = time.split(':')
  return `${h.padStart(2, '0')}:${m.padStart(2, '0')}`
}

function range(start: string, end: string): string {
  return `${hhmm(start)} – ${hhmm(end)}`
}

/**
 * Builds one card per appointment, break and blocked interval for a day.
 * - Appointments are always shown (even if unaligned or outside regular rules).
 * - Breaks/blocks are shown only when they overlap a regular rule (as before).
 * - Cancelled appointments are never shown.
 * - Date-specific rules apply only when specificDate === dateStr (like booking:
 *   they add to the weekly rules). Date-specific breaks/blocks always show;
 *   date-specific regular entries count as regular hours for weekly breaks.
 * - Sorted by start time; ids are unique within the day.
 */
export function buildDayCards(
  dayRules: DayRule[],
  dayAppointments: DayAppointment[],
  dayOfWeek: number,
  dateStr?: string,
): DayCard[] {
  dayRules = dayRules.filter((r) => !r.specificDate || r.specificDate === dateStr)
  dayAppointments = dayAppointments.filter((a) => a.status !== 'cancelled')
  const regular = dayRules.filter((r) => r.type === 'regular')
  const overlapsRegular = (r: DayRule) =>
    regular.some(
      (g) =>
        toMinutes(r.startTime) < toMinutes(g.endTime) &&
        toMinutes(r.endTime) > toMinutes(g.startTime),
    )

  const entries: Array<{ start: number; card: Omit<DayCard, 'id'> }> = []

  for (const type of ['break', 'blocked'] as const) {
    for (const r of dayRules) {
      if (r.type !== type) continue
      if (!r.specificDate && !overlapsRegular(r)) continue
      entries.push({
        start: toMinutes(r.startTime),
        card: {
          time: range(r.startTime, r.endTime),
          title: r.label ?? (type === 'break' ? 'Break' : 'Blocked'),
          type,
        },
      })
    }
  }

  for (const apt of dayAppointments) {
    entries.push({
      start: toMinutes(apt.startTime),
      card: {
        time: range(apt.startTime, apt.endTime),
        title: apt.patientName.split(' ')[0],
        type: 'appointment',
        appointment: apt,
      },
    })
  }

  // Array.prototype.sort is stable → ties keep insertion order
  entries.sort((a, b) => a.start - b.start)

  return entries.map((e, i) => ({
    id: `${e.card.type}-${dayOfWeek}-${i + 1}`,
    ...e.card,
  }))
}
