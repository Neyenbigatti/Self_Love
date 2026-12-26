import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { treatmentTypes, appointments } from '@/lib/db/schema';
import { eq, and, inArray } from 'drizzle-orm';
import { getSession } from '@/lib/auth';
import { requireRole } from '@/lib/api/auth-guard';
import { validate } from '@/lib/api/validators/common';
import { updateTreatmentSchema } from '@/lib/api/validators/treatments';
import { treatmentNameExists } from '@/lib/api/treatment-names';
import { isTreatmentNameUniqueViolation } from '@/lib/treatments/unique-name-error';
import { serverError, notFound, forbidden, conflict } from '@/lib/api/errors';

// Appointment statuses that block deleting a treatment type
const ACTIVE_APPOINTMENT_STATUSES = ['pending', 'confirmed'] as const;

// ─── PATCH /api/treatment-types/[id] ──────────────────────────────────────────
// Professional only: update own treatment type
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const session = await getSession();
    const auth = requireRole(session, 'professional');
    if (!('user' in auth)) return auth;
    const { user } = auth;

    const [existing] = await db
      .select()
      .from(treatmentTypes)
      .where(eq(treatmentTypes.id, id))
      .limit(1);

    if (!existing) {
      return notFound('Tipo de tratamiento no encontrado');
    }

    if (existing.professionalId !== user.id) {
      return forbidden();
    }

    const body = await request.json();
    const parsed = validate(updateTreatmentSchema, body);
    if ('response' in parsed) return parsed.response;

    const data = parsed.data;

    // ── Unique name per professional (case-insensitive) ──────────────────────
    if (data.name !== undefined && (await treatmentNameExists(user.id, data.name, id))) {
      return conflict('Ya existe un tratamiento con este nombre');
    }

    const renamed = data.name !== undefined && data.name !== existing.name;

    // Rename + appointment name copies are stored atomically (all statuses,
    // only rows linked by treatmentTypeId).
    const result = await db.transaction(async (tx) => {
      const [row] = await tx
      .update(treatmentTypes)
      .set({
        ...(data.name !== undefined && { name: data.name }),
        ...(data.duration !== undefined && { duration: data.duration }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.price !== undefined && { price: data.price }),
        ...(data.isActive !== undefined && { isActive: data.isActive }),
        ...(data.category !== undefined && { category: data.category }),
        ...(data.sortOrder !== undefined && { sortOrder: data.sortOrder }),
      })
      .where(eq(treatmentTypes.id, id))
      .returning();

      if (renamed) {
        await tx
          .update(appointments)
          .set({ treatmentType: data.name as string })
          .where(eq(appointments.treatmentTypeId, id));
      }
      return row;
    });

    return NextResponse.json({ treatmentType: result });
  } catch (error) {
    // Lost a race past the pre-check: the transaction already rolled back.
    if (isTreatmentNameUniqueViolation(error)) {
      return conflict('Ya existe un tratamiento con este nombre');
    }
    console.error('[treatment-types] PATCH error:', error);
    return serverError(error);
  }
}

// ─── DELETE /api/treatment-types/[id] ─────────────────────────────────────────
// Professional only: delete only if no active appointments reference this type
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
      .select()
      .from(treatmentTypes)
      .where(eq(treatmentTypes.id, id))
      .limit(1);

    if (!existing) {
      return notFound('Tipo de tratamiento no encontrado');
    }

    if (existing.professionalId !== user.id) {
      return forbidden();
    }

    // ── Check for active appointments referencing this treatment type ────────
    const [activeAppointment] = await db
      .select({ id: appointments.id })
      .from(appointments)
      .where(
        and(
          eq(appointments.treatmentTypeId, id),
          inArray(appointments.status, [...ACTIVE_APPOINTMENT_STATUSES]),
        ),
      )
      .limit(1);

    if (activeAppointment) {
      return conflict(
        'No se puede eliminar el tratamiento: tiene turnos activos asociados',
      );
    }

    await db.delete(treatmentTypes).where(eq(treatmentTypes.id, id));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[treatment-types] DELETE error:', error);
    return serverError(error);
  }
}
