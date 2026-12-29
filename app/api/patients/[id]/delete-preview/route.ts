import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { getSession } from '@/lib/auth';
import { requireRole } from '@/lib/api/auth-guard';
import { serverError, notFound } from '@/lib/api/errors';
import { countPatientAppointments } from '@/lib/patients/delete-patient';

// ─── GET /api/patients/[id]/delete-preview ───────────────────────────────────
// Professional only: how many appointments (any status) deleting the patient removes.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const session = await getSession();
    const auth = requireRole(session, 'professional');
    if (!('user' in auth)) return auth;

    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.id, id), eq(users.role, 'patient')))
      .limit(1);
    if (!existing) return notFound('Paciente no encontrado');

    return NextResponse.json({ appointmentCount: await countPatientAppointments(id) });
  } catch (error) {
    console.error('[patients] delete-preview error:', error);
    return serverError(error);
  }
}
