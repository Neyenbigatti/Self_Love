/**
 * Derive the confirmed subset from an unfiltered week of appointments.
 * Equivalent to GET /api/appointments?...&status=confirmed (plain equality filter,
 * same columns, same date/startTime ordering), so one week request serves both.
 */
export function filterConfirmed<T extends { status: string }>(appointments: T[]): T[] {
  return appointments.filter((a) => a.status === 'confirmed')
}
