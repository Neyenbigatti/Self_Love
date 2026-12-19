import { and, eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { appointments } from '@/lib/db/schema';

export type AppointmentChanges = Partial<
  Pick<
    typeof appointments.$inferInsert,
    'status' | 'treatmentType' | 'treatmentTypeId' | 'date' | 'startTime' | 'endTime' | 'notes'
  >
>;

/**
 * Applies `changes` only if the appointment still has `expectedStatus`
 * (WHERE id = ? AND status = ?), so a concurrent status change between the
 * route's read and this write cannot slip an invalid transition through.
 * Returns the updated row, or null when no row matched (nothing written).
 */
export async function updateAppointmentIfStatus(
  id: string,
  expectedStatus: typeof appointments.$inferSelect.status,
  changes: AppointmentChanges,
) {
  const [row] = await db
    .update(appointments)
    .set(changes)
    .where(and(eq(appointments.id, id), eq(appointments.status, expectedStatus)))
    .returning();
  return row ?? null;
}
