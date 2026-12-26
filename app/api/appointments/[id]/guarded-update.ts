import { and, eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { appointments } from '@/lib/db/schema';

export type AppointmentChanges = Partial<
  Pick<
    typeof appointments.$inferInsert,
    'status' | 'treatmentType' | 'treatmentTypeId' | 'date' | 'startTime' | 'endTime' | 'notes'
  >
>;

export type AppointmentExpected = Pick<
  typeof appointments.$inferSelect,
  'status' | 'date' | 'startTime' | 'endTime'
>;

/**
 * Optimistic guarded write: applies `changes` only if the appointment still has
 * the status, date, startTime and endTime the route read
 * (WHERE id = ? AND status = ? AND date = ? AND start_time = ? AND end_time = ?),
 * so a concurrent status change or reschedule between the route's read and
 * this write cannot slip through or be overwritten.
 * Returns the updated row, or null when no row matched (nothing written):
 * the row was changed or deleted; callers distinguish by re-checking existence.
 */
export async function updateAppointmentIfStatus(
  id: string,
  expected: AppointmentExpected,
  changes: AppointmentChanges,
) {
  const [row] = await db
    .update(appointments)
    .set(changes)
    .where(
      and(
        eq(appointments.id, id),
        eq(appointments.status, expected.status),
        eq(appointments.date, expected.date),
        eq(appointments.startTime, expected.startTime),
        eq(appointments.endTime, expected.endTime),
      ),
    )
    .returning();
  return row ?? null;
}
