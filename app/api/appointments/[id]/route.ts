import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { appointments, users } from '@/lib/db/schema';
import { eq, and, or, lte, gte, lt, gt, ne } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { getSession } from '@/lib/auth';
import { requireRole } from '@/lib/api/auth-guard';
import { validate } from '@/lib/api/validators/common';
import { updateAppointmentSchema } from '@/lib/api/validators/appointments';
import { checkBookable, checkLeadTime } from '@/lib/availability/booking';
import { updateAppointmentIfStatus } from './guarded-update';
import { badRequest, serverError, conflict, notFound, forbidden } from '@/lib/api/errors';

// ─── Valid status transitions ────────────────────────────────────────────────
const VALID_TRANSITIONS: Record<string, string[]> = {
  pending: ['confirmed', 'cancelled', 'completed'],
  confirmed: ['cancelled', 'completed'],
  completed: [],
  cancelled: [],
};

// ─── GET /api/appointments/[id] ──────────────────────────────────────────────
// Ownership-enforced single appointment retrieval
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const session = await getSession();
    const auth = requireRole(session, 'professional', 'patient');
    if (!('user' in auth)) return auth;
    const { user } = auth;

    const professionalUser = alias(users, 'professional');

    const [appointment] = await db
      .select({
        id: appointments.id,
        patientId: appointments.patientId,
        professionalId: appointments.professionalId,
        treatmentType: appointments.treatmentType,
        treatmentTypeId: appointments.treatmentTypeId,
        date: appointments.date,
        startTime: appointments.startTime,
        endTime: appointments.endTime,
        status: appointments.status,
        notes: appointments.notes,
        createdAt: appointments.createdAt,
        patientName: users.name,
        patientAvatar: users.avatar,
        professionalName: professionalUser.name,
      })
      .from(appointments)
      .leftJoin(users, eq(appointments.patientId, users.id))
      .leftJoin(professionalUser, eq(appointments.professionalId, professionalUser.id))
      .where(eq(appointments.id, id))
      .limit(1);

    if (!appointment) {
      return notFound('Turno no encontrado');
    }

    // Ownership check
    if (
      (user.role === 'professional' &&
        appointment.professionalId !== user.id) ||
      (user.role === 'patient' && appointment.patientId !== user.id)
    ) {
      return forbidden();
    }

    return NextResponse.json({ appointment });
  } catch (error) {
    console.error('[appointments] GET by id error:', error);
    return serverError(error);
  }
}

// ─── PATCH /api/appointments/[id] ────────────────────────────────────────────
// Status transitions with overlap re-check on reschedule
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const session = await getSession();
    const auth = requireRole(session, 'professional', 'patient');
    if (!('user' in auth)) return auth;
    const { user } = auth;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return badRequest('JSON inválido');
    }
    const parsed = validate(updateAppointmentSchema, body);
    if ('response' in parsed) return parsed.response;

    const data = parsed.data;

    // Nothing updatable after validation ({} or unknown-only keys). Checked
    // before the DB fetch, so a missing appointment also yields 400 here.
    if (Object.values(data).every((v) => v === undefined)) {
      return badRequest('No hay cambios para aplicar');
    }

    // ── Fetch existing appointment ──────────────────────────────────────────
    const [existing] = await db
      .select()
      .from(appointments)
      .where(eq(appointments.id, id))
      .limit(1);

    if (!existing) {
      return notFound('Turno no encontrado');
    }

    // Ownership check
    if (
      (user.role === 'professional' &&
        existing.professionalId !== user.id) ||
      (user.role === 'patient' && existing.patientId !== user.id)
    ) {
      return forbidden();
    }

    // Patients may only cancel (or reschedule, which sends no status)
    if (user.role === 'patient' && data.status !== undefined && data.status !== 'cancelled') {
      return forbidden('Patients can only cancel their appointments');
    }

    // Patient edit restrictions (R1-002): cancel alone, or reschedule a pending appointment
    if (user.role === 'patient') {
      if (data.treatmentType !== undefined || data.treatmentTypeId !== undefined) {
        return forbidden('Patients cannot change the treatment');
      }
      if (data.notes !== undefined) {
        return forbidden('Patients cannot edit appointment notes');
      }
      const reschedules =
        data.date !== undefined || data.startTime !== undefined || data.endTime !== undefined;
      if (reschedules && data.status === 'cancelled') {
        return forbidden('Patients cannot reschedule while cancelling');
      }
      if (reschedules && existing.status !== 'pending') {
        return forbidden(
          existing.status === 'confirmed'
            ? 'Una vez confirmado, el paciente solo puede cancelarlo.'
            : 'Solo se pueden reprogramar turnos pendientes; solicitá un turno nuevo.',
        );
      }
    }

    // ── Status transition validation ───────────────────────────────────────
    if (data.status && data.status !== existing.status) {
      const allowed = VALID_TRANSITIONS[existing.status] ?? [];
      if (!allowed.includes(data.status)) {
        return conflict(
          `Cannot transition from '${existing.status}' to '${data.status}'`,
        );
      }
      // Only professionals can mark as completed
      if (data.status === 'completed' && user.role !== 'professional') {
        return forbidden('Only professionals can mark appointments as completed');
      }
    }

    // ── Minimum lead time when a patient reschedules ────────────────────────
    if (
      user.role === 'patient' &&
      (data.date || data.startTime || data.endTime) &&
      data.status !== 'cancelled'
    ) {
      const tooSoon = checkLeadTime(
        data.date ?? existing.date,
        data.startTime ?? existing.startTime,
      );
      if (tooSoon) return badRequest(tooSoon);
    }

    // ── Re-check overlap if rescheduling ────────────────────────────────────
    const newDate = data.date ?? existing.date;
    const newStartTime = data.startTime ?? existing.startTime;
    const newEndTime = data.endTime ?? existing.endTime;

    if (data.date || data.startTime || data.endTime) {
      const [overlap] = await db
        .select({ id: appointments.id })
        .from(appointments)
        .where(
          and(
            eq(appointments.professionalId, existing.professionalId),
            eq(appointments.date, newDate),
            ne(appointments.id, id),
            ne(appointments.status, 'cancelled'),
            or(
              and(
                lte(appointments.startTime, newStartTime),
                gt(appointments.endTime, newStartTime),
              ),
              and(
                lt(appointments.startTime, newEndTime),
                gte(appointments.endTime, newEndTime),
              ),
              and(
                gte(appointments.startTime, newStartTime),
                lte(appointments.endTime, newEndTime),
              ),
            ),
          ),
        )
        .limit(1);

      if (overlap) {
        return conflict('Updated time slot overlaps with an existing appointment');
      }
    }

    // ── Availability check when a patient reschedules ───────────────────────
    if (
      user.role === 'patient' &&
      (data.date || data.startTime || data.endTime) &&
      data.status !== 'cancelled'
    ) {
      const unavailable = await checkBookable(db, {
        professionalId: existing.professionalId,
        date: newDate,
        startTime: newStartTime,
        endTime: newEndTime,
        excludeAppointmentId: id,
      });
      if (unavailable) return conflict(unavailable);
    }

    // ── Update ──────────────────────────────────────────────────────────────
    // Conditional on the status read above, so a concurrent change can't
    // apply an invalid transition.
    const result = await updateAppointmentIfStatus(id, existing, {
        ...(data.status !== undefined && { status: data.status as typeof appointments.status.enumValues[number] }),
        ...(data.treatmentType !== undefined && {
          treatmentType: data.treatmentType,
        }),
        ...(data.treatmentTypeId !== undefined && {
          treatmentTypeId: data.treatmentTypeId,
        }),
        ...(data.date !== undefined && { date: data.date }),
        ...(data.startTime !== undefined && { startTime: data.startTime }),
        ...(data.endTime !== undefined && { endTime: data.endTime }),
        ...(data.notes !== undefined && { notes: data.notes }),
    });

    if (!result) {
      const [stillThere] = await db
        .select({ id: appointments.id })
        .from(appointments)
        .where(eq(appointments.id, id))
        .limit(1);
      if (!stillThere) return notFound('Turno no encontrado');
      return conflict('El turno fue modificado por otra persona. Recargá e intentá de nuevo.');
    }

    return NextResponse.json({ appointment: result });
  } catch (error) {
    console.error('[appointments] PATCH error:', error);
    return serverError(error);
  }
}

// ─── DELETE /api/appointments/[id] ───────────────────────────────────────────
// Professional only — hard delete
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const session = await getSession();
    const auth = requireRole(session, 'professional');
    if (!('user' in auth)) return auth;
    const { user } = auth;

    const [existing] = await db
      .select({ id: appointments.id, professionalId: appointments.professionalId })
      .from(appointments)
      .where(eq(appointments.id, id))
      .limit(1);

    if (!existing) {
      return notFound('Turno no encontrado');
    }

    if (existing.professionalId !== user.id) {
      return forbidden();
    }

    await db.delete(appointments).where(eq(appointments.id, id));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[appointments] DELETE error:', error);
    return serverError(error);
  }
}
