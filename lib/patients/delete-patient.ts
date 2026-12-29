import { eq, and, count } from 'drizzle-orm';
import { db } from '@/lib/db';
import {
  users,
  appointments,
  verificationTokens,
  clinicalNotes,
  explorations,
  medicalHistories,
} from '@/lib/db/schema';

export const PATIENT_HAS_HISTORY_MESSAGE =
  'Solo se pueden eliminar pacientes sin historia clínica (notas, exploraciones o historial médico)';

export async function countPatientAppointments(patientId: string): Promise<number> {
  const [row] = await db.select({ n: count() }).from(appointments).where(eq(appointments.patientId, patientId));
  return row?.n ?? 0;
}

/**
 * In ONE transaction: if the patient has clinical history (notes, explorations
 * and their photos, or medical history) nothing is deleted and 'has_history'
 * is returned; otherwise their appointments (any status), verification tokens
 * and the user are deleted atomically and 'deleted' is returned.
 */
export async function deletePatientCascade(
  patientId: string,
): Promise<'deleted' | 'has_history'> {
  return db.transaction(async (tx) => {
    const [note] = await tx.select({ id: clinicalNotes.id }).from(clinicalNotes).where(eq(clinicalNotes.patientId, patientId)).limit(1);
    const [exploration] = await tx.select({ id: explorations.id }).from(explorations).where(eq(explorations.patientId, patientId)).limit(1);
    const [history] = await tx.select({ id: medicalHistories.id }).from(medicalHistories).where(eq(medicalHistories.patientId, patientId)).limit(1);
    if (note || exploration || history) return 'has_history' as const;

    await tx.delete(appointments).where(eq(appointments.patientId, patientId));
    await tx.delete(verificationTokens).where(eq(verificationTokens.userId, patientId));
    await tx.delete(users).where(and(eq(users.id, patientId), eq(users.role, 'patient')));
    return 'deleted' as const;
  });
}
