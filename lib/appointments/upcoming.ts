import type { Appointment } from '@/lib/types'

/** Patient-home "Próximos": today or later, and still active (not cancelled/completed). Completed ones live in history only. */
export function isUpcomingAppointment(
  apt: Pick<Appointment, 'date' | 'status'>,
  startOfToday: Date,
): boolean {
  return apt.date >= startOfToday && apt.status !== 'cancelled' && apt.status !== 'completed'
}
