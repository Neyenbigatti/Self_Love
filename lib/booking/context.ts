/**
 * Booking context shown on the login/register card when the visitor comes from
 * the public booking picker. Pure (Storage-like injected, no DOM).
 *
 * Trust model: the URL only carries ids/date/time. The treatment NAME comes from
 * the picker's own stored selection and is shown only if that selection matches
 * the URL's treatmentId/date/time exactly and is unexpired. Nothing from the URL
 * is displayed verbatim.
 */
import { safeRedirectPath } from '@/lib/auth/safe-redirect';
import type { StorageLike } from '@/lib/booking/pending';

export const BOOKING_SELECTION_KEY = 'selflove:booking-selection';
export const BOOKING_SELECTION_TTL_MS = 24 * 60 * 60 * 1000;

/** Anchor id of the landing booking picker; shared by the picker and the banner link. */
export const BOOKING_PICKER_ID = 'reservar';
export const BOOKING_PICKER_HREF = `/#${BOOKING_PICKER_ID}`;

export interface BookingSelection {
  treatmentId: string;
  name: string;
  date: string;
  time: string;
}

export interface BookingContext {
  /** Verified treatment name + "Lunes 28/12 · 08:00 hs", or null when any piece is missing/invalid/mismatched. */
  summary: { name: string; slotLine: string } | null;
}

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/** "Martes 30/12 · 10:00 hs" from a calendar date (no UTC shifting) and HH:mm; null if invalid. */
export function formatSlotLine(date: unknown, time: unknown): string | null {
  if (typeof date !== 'string' || typeof time !== 'string') return null;
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!d || !t) return null;
  const [y, mo, da] = [Number(d[1]), Number(d[2]), Number(d[3])];
  const dt = new Date(Date.UTC(y, mo - 1, da));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== da) return null;
  const wd = WEEKDAYS[dt.getUTCDay()];
  return `${wd.charAt(0).toUpperCase()}${wd.slice(1)} ${d[3]}/${d[2]} · ${time} hs`;
}

/** Persists the picker's own selection (valid date/time only). Returns whether it was stored. */
export function saveBookingSelection(storage: StorageLike | null, sel: BookingSelection, now: number): boolean {
  if (!storage || !sel.treatmentId || !sel.name || formatSlotLine(sel.date, sel.time) === null) return false;
  try {
    storage.setItem(BOOKING_SELECTION_KEY, JSON.stringify({ ...sel, expiresAt: now + BOOKING_SELECTION_TTL_MS }));
    return true;
  } catch {
    return false;
  }
}

/** Reads the stored selection (does not clear it); null if absent, malformed or expired. */
export function readBookingSelection(storage: StorageLike | null, now: number): BookingSelection | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(BOOKING_SELECTION_KEY);
    if (raw === null) return null;
    const p: unknown = JSON.parse(raw);
    if (typeof p !== 'object' || p === null) return null;
    const { treatmentId, name, date, time, expiresAt } = p as Record<string, unknown>;
    if (typeof treatmentId !== 'string' || typeof name !== 'string' || !treatmentId || !name) return null;
    if (typeof date !== 'string' || typeof time !== 'string') return null;
    if (typeof expiresAt !== 'number' || !Number.isFinite(expiresAt) || now >= expiresAt) return null;
    return { treatmentId, name, date, time };
  } catch {
    return null;
  }
}

/**
 * Banner context for a ?redirect= value. null → no banner (not a booking flow).
 * Otherwise a banner, with a summary only when the stored selection matches the URL.
 */
export function resolveBookingContext(redirect: unknown, stored: BookingSelection | null): BookingContext | null {
  const safe = safeRedirectPath(redirect, 'patient');
  if (!safe) return null;
  const url = new URL(safe, 'http://booking.invalid');
  if (url.pathname !== '/patient/book') return null;

  const q = url.searchParams;
  const line = formatSlotLine(q.get('date'), q.get('time'));
  if (
    line === null ||
    !stored ||
    stored.treatmentId !== q.get('treatmentId') ||
    stored.date !== q.get('date') ||
    stored.time !== q.get('time')
  ) {
    return { summary: null };
  }
  return { summary: { name: stored.name, slotLine: line } };
}
