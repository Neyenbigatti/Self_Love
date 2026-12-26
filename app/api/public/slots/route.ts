import { NextResponse } from 'next/server';
import { and, eq, gte, inArray, isNotNull, lte, or } from 'drizzle-orm';
import { db } from '@/lib/db';
import { availability, appointments, treatmentTypes } from '@/lib/db/schema';
import { badRequest, notFound, serverError } from '@/lib/api/errors';
import { isRealCalendarDate } from '@/lib/api/validators/common';
import { clinicNow, meetsLeadTime } from '@/lib/availability/now';
import { computeSlots } from '@/lib/availability/slots';
import { getClinicProfessional, clinicProfessionalMissing } from '@/lib/clinic/professional';
import { BOOKING_WINDOW_DAYS } from '@/lib/constants';
import { enforceRateLimit, getClientIp, RATE_LIMITS } from '@/lib/security/rate-limit';

/** Days returned per request (from … from+13). */
export const PUBLIC_SLOTS_RANGE_DAYS = 14;

const addDays = (date: string, n: number) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

// ─── GET /api/public/slots?treatmentId=…&from=YYYY-MM-DD ─────────────────────
// PUBLIC (no session). Returns ONLY the free start times of the clinic
// professional for a treatment, per day. Never exposes patients, appointment
// ids, notes or who holds a taken slot. Same rules as /api/availability/slots
// for patients (tramos, breaks, blocks, appointments, 1 h lead, clinic TZ).
export async function GET(request: Request) {
  try {
    const limited = await enforceRateLimit('public-slots:ip', getClientIp(request), RATE_LIMITS.publicSlotsIp);
    if (limited) return limited;

    const { searchParams } = new URL(request.url);
    const treatmentId = searchParams.get('treatmentId')?.trim();
    const fromParam = searchParams.get('from');

    if (!treatmentId) return badRequest('El tratamiento es obligatorio');
    if (fromParam !== null && !isRealCalendarDate(fromParam)) {
      return badRequest('La fecha debe tener el formato AAAA-MM-DD');
    }

    const now = clinicNow();
    const from = fromParam && fromParam > now.today ? fromParam : now.today;
    // The appointment validators reject date > startOfDay(today) + BOOKING_WINDOW_DAYS
    // (date compared at 12:00), so the last bookable day is today + WINDOW - 1.
    const lastBookable = addDays(now.today, BOOKING_WINDOW_DAYS - 1);
    if (from > lastBookable) {
      return badRequest('La fecha está fuera del período de reservas');
    }
    const rangeEnd = addDays(from, PUBLIC_SLOTS_RANGE_DAYS - 1);
    const to = rangeEnd < lastBookable ? rangeEnd : lastBookable;

    const professional = await getClinicProfessional(db);
    if (!professional) return clinicProfessionalMissing();

    const [treatment] = await db
      .select({ duration: treatmentTypes.duration })
      .from(treatmentTypes)
      .where(
        and(
          eq(treatmentTypes.id, treatmentId),
          eq(treatmentTypes.professionalId, professional.id),
          eq(treatmentTypes.isActive, true),
        ),
      )
      .limit(1);
    if (!treatment) return notFound('Tratamiento no encontrado');

    const dates: string[] = [];
    for (let d = from; d <= to; d = addDays(d, 1)) dates.push(d);

    const entries = await db
      .select()
      .from(availability)
      .where(
        and(
          eq(availability.professionalId, professional.id),
          or(
            isNotNull(availability.dayOfWeek),
            and(gte(availability.specificDate, from), lte(availability.specificDate, to)),
          ),
        ),
      );
    const busy = await db
      .select({ date: appointments.date, startTime: appointments.startTime, endTime: appointments.endTime })
      .from(appointments)
      .where(
        and(
          eq(appointments.professionalId, professional.id),
          gte(appointments.date, from),
          lte(appointments.date, to),
          inArray(appointments.status, ['pending', 'confirmed']),
        ),
      );

    const days: { date: string; times: string[] }[] = [];
    for (const date of dates) {
      const [y, m, d] = date.split('-').map(Number);
      const dayOfWeek = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
      const dayEntries = entries.filter((e) => e.dayOfWeek === dayOfWeek || e.specificDate === date);
      if (dayEntries.length === 0) continue;
      const times = computeSlots(dayEntries, busy.filter((b) => b.date === date), date, treatment.duration)
        .filter((s) => s.available && meetsLeadTime(date, s.time, now))
        .map((s) => s.time);
      if (times.length > 0) days.push({ date, times });
    }

    return NextResponse.json({ treatmentId, from, to, days });
  } catch (error) {
    console.error('[public-slots] GET error:', error);
    return serverError(error);
  }
}
