import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { availability, appointments } from '@/lib/db/schema';
import { eq, and, or, inArray } from 'drizzle-orm';
import { getSession } from '@/lib/auth';
import { requireRole } from '@/lib/api/auth-guard';
import { badRequest, serverError } from '@/lib/api/errors';
import { isRealCalendarDate } from '@/lib/api/validators/common';
import { clinicNow, meetsLeadTime } from '@/lib/availability/now';
import { computeSlots } from '@/lib/availability/slots';
import { getClinicProfessional, clinicProfessionalMissing } from '@/lib/clinic/professional';

// ─── GET /api/availability/slots ─────────────────────────────────────────────
// Calculate available 30-min slots for a given date and professional.
// Accessible by both roles (professionals checking their own availability,
// patients booking).
export async function GET(request: Request) {
  try {
    const session = await getSession();
    const auth = requireRole(session, 'professional', 'patient');
    if (!('user' in auth)) return auth;
    const { user } = auth;

    // ── Parse query params ──────────────────────────────────────────────────
    const { searchParams } = new URL(request.url);
    const date = searchParams.get('date');
    const requestedProfessionalId = searchParams.get('professionalId')?.trim();
    const durationParam = searchParams.get('duration');

    if (!date || !isRealCalendarDate(date)) {
      return badRequest('La fecha es obligatoria (AAAA-MM-DD)');
    }

    // Patients never choose the professional; professionals default to themselves.
    let professionalId: string;
    if (user.role === 'patient') {
      const clinicProfessional = await getClinicProfessional(db);
      if (!clinicProfessional) return clinicProfessionalMissing();
      professionalId = clinicProfessional.id;
    } else {
      professionalId = requestedProfessionalId || user.id;
    }

    // ── Parse optional duration param ────────────────────────────────────────
    let slotDuration = 30;
    if (durationParam) {
      const d = parseInt(durationParam, 10);
      if (isNaN(d) || d <= 0 || String(d) !== durationParam) {
        return badRequest('duration must be a positive integer');
      }
      if (d % 5 !== 0) {
        return badRequest('duration must be a multiple of 5');
      }
      slotDuration = d;
    }

    // ── Resolve day of week from date ───────────────────────────────────────
    const [y, m, d] = date.split('-').map(Number);
    const dayOfWeek = new Date(y, m - 1, d).getDay();

    // ── Step 1: Query availability entries ──────────────────────────────────
    const entries = await db
      .select()
      .from(availability)
      .where(
        and(
          eq(availability.professionalId, professionalId),
          or(
            eq(availability.dayOfWeek, dayOfWeek),
            eq(availability.specificDate, date),
          ),
        ),
      );

    if (entries.length === 0) {
      return NextResponse.json({ slots: [], date, professionalId });
    }

    // ── Step 6: Fetch existing appointments for the date/professional ──────
    const existingAppointments = await db
      .select({ startTime: appointments.startTime, endTime: appointments.endTime })
      .from(appointments)
      .where(
        and(
          eq(appointments.professionalId, professionalId),
          eq(appointments.date, date),
          inArray(appointments.status, ['pending', 'confirmed']),
        ),
      );

    // ── Steps 2–6: pure computation (full-day block, breaks, blocked, appointments) ──
    let slots = computeSlots(entries, existingAppointments, date, slotDuration);
    // Patients can't book slots starting before now + 60 min (clinic timezone).
    // The professional's own view is unchanged (they may override).
    if (user.role === 'patient') {
      const now = clinicNow();
      slots = slots.filter((s) => meetsLeadTime(date, s.time, now));
    }

    return NextResponse.json({ slots, date, professionalId });
  } catch (error) {
    console.error('[slots] GET error:', error);
    return serverError(error);
  }
}
