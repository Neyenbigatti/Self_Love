import { and, eq, inArray, ne, or } from 'drizzle-orm';
import type { db as Db } from '@/lib/db';
import { appointments, availability } from '@/lib/db/schema';
import { isRealCalendarDate } from '@/lib/api/validators/common';
import { computeSlots, timeToMinutes } from './slots';
import { clinicNow, meetsLeadTime, MIN_LEAD_MESSAGE } from './now';

export const SLOT_UNAVAILABLE_MESSAGE = 'El horario seleccionado no está disponible.';

/** Patient lead-time guard: error message when the start is < now + 60 min (clinic timezone), else null. */
export function checkLeadTime(date: string, startTime: string, now: Date = new Date()): string | null {
  return meetsLeadTime(date, startTime, clinicNow(now)) ? null : MIN_LEAD_MESSAGE;
}

/**
 * Server-side booking guard: the requested start time must be an available
 * slot according to the same computation as GET /api/availability/slots
 * (regular rules, breaks, blocked intervals/days, existing appointments).
 * Returns an error message, or null when the slot can be booked.
 * `excludeAppointmentId` ignores that appointment (rescheduling).
 */
export async function checkBookable(
  db: typeof Db,
  q: {
    professionalId: string;
    date: string;
    startTime: string;
    endTime: string;
    excludeAppointmentId?: string;
  },
): Promise<string | null> {
  const duration = timeToMinutes(q.endTime) - timeToMinutes(q.startTime);
  if (!(duration > 0)) return SLOT_UNAVAILABLE_MESSAGE;

  // One canonical date string for every lookup: reject anything JS would normalize.
  if (!isRealCalendarDate(q.date)) return SLOT_UNAVAILABLE_MESSAGE;
  const [y, m, d] = q.date.split('-').map(Number);
  const dayOfWeek = new Date(y, m - 1, d).getDay();

  const entries = await db
    .select()
    .from(availability)
    .where(
      and(
        eq(availability.professionalId, q.professionalId),
        or(eq(availability.dayOfWeek, dayOfWeek), eq(availability.specificDate, q.date)),
      ),
    );

  const busy = await db
    .select({ startTime: appointments.startTime, endTime: appointments.endTime })
    .from(appointments)
    .where(
      and(
        eq(appointments.professionalId, q.professionalId),
        eq(appointments.date, q.date),
        inArray(appointments.status, ['pending', 'confirmed']),
        ...(q.excludeAppointmentId ? [ne(appointments.id, q.excludeAppointmentId)] : []),
      ),
    );

  // The whole [start, end) interval must sit inside one regular interval.
  const start = timeToMinutes(q.startTime);
  const end = timeToMinutes(q.endTime);
  const fits = entries.some(
    (e) =>
      e.type === 'regular' &&
      timeToMinutes(e.startTime) <= start &&
      end <= timeToMinutes(e.endTime),
  );
  if (!fits) return SLOT_UNAVAILABLE_MESSAGE;

  const slots = computeSlots(entries, busy, q.date, duration);
  const slot = slots.find((s) => s.time === q.startTime);
  return slot?.available ? null : SLOT_UNAVAILABLE_MESSAGE;
}
