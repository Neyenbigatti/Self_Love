import { NextResponse } from 'next/server';
import { eq, and, or, lte, gte, lt, gt, ne } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import type { SessionUser } from '@/lib/auth';
import type { db as Db } from '@/lib/db';
import { appointments } from '@/lib/db/schema';
import { requireRole } from '@/lib/api/auth-guard';
import { validate } from '@/lib/api/validators/common';
import { createAppointmentSchema } from '@/lib/api/validators/appointments';
import { badRequest, conflict } from '@/lib/api/errors';
import { checkBookable, checkLeadTime } from '@/lib/availability/booking';
import { getClinicProfessional, clinicProfessionalMissing } from '@/lib/clinic/professional';

// Core of POST /api/appointments, with the session and db injected so it can
// be tested against a temporary DB.
export async function createAppointment(
  session: SessionUser | null,
  body: unknown,
  db: typeof Db,
  now: Date = new Date(),
): Promise<NextResponse> {
  const auth = requireRole(session, 'professional', 'patient');
  if (!('user' in auth)) return auth;
  const { user } = auth;

  const parsed = validate(createAppointmentSchema, body);
  if ('response' in parsed) return parsed.response;

  const data = parsed.data;

  // ── Resolve professional/patient IDs and status ─────────────────────────
  let professionalId: string;
  let patientId: string;
  const status = user.role === 'professional' ? 'confirmed' : 'pending';

  if (user.role === 'professional') {
    professionalId = user.id;
    patientId = data.patientId;
  } else {
    // Patient creates appointment for themselves. The professional is always the
    // clinic's single professional; any client-supplied professionalId is ignored.
    const rawBody = body as Record<string, unknown>;
    if (typeof rawBody.patientId !== 'string' || rawBody.patientId !== user.id) {
      return badRequest('No pudimos validar tu sesión. Volvé a iniciar sesión e intentá de nuevo.');
    }
    const clinicProfessional = await getClinicProfessional(db);
    if (!clinicProfessional) return clinicProfessionalMissing();
    patientId = user.id;
    professionalId = clinicProfessional.id;
  }

  // ── Minimum lead time (patients only; the professional may override) ─────
  if (user.role === 'patient') {
    const tooSoon = checkLeadTime(data.date, data.startTime, now);
    if (tooSoon) return badRequest(tooSoon);
  }

  // ── Overlap check ───────────────────────────────────────────────────────
  const [overlap] = await db
    .select({ id: appointments.id })
    .from(appointments)
    .where(
      and(
        eq(appointments.professionalId, professionalId),
        eq(appointments.date, data.date),
        ne(appointments.status, 'cancelled'),
        or(
          and(
            lte(appointments.startTime, data.startTime),
            gt(appointments.endTime, data.startTime),
          ),
          and(
            lt(appointments.startTime, data.endTime),
            gte(appointments.endTime, data.endTime),
          ),
          and(
            gte(appointments.startTime, data.startTime),
            lte(appointments.endTime, data.endTime),
          ),
        ),
      ),
    )
    .limit(1);

  if (overlap) {
    return conflict('El horario seleccionado coincide con una reserva existente.');
  }

  // ── Availability check (patients): same computation as the slots endpoint ──
  if (user.role === 'patient') {
    const unavailable = await checkBookable(db, {
      professionalId,
      date: data.date,
      startTime: data.startTime,
      endTime: data.endTime,
    });
    if (unavailable) return conflict(unavailable);
  }

  // ── Insert ──────────────────────────────────────────────────────────────
  const id = randomUUID();
  const [appointment] = await db
    .insert(appointments)
    .values({
      id,
      professionalId,
      patientId,
      treatmentType: data.treatmentType,
      treatmentTypeId: data.treatmentTypeId ?? null,
      date: data.date,
      startTime: data.startTime,
      endTime: data.endTime,
      status,
      notes: data.notes ?? null,
    })
    .returning();

  return NextResponse.json({ appointment }, { status: 201 });
}
