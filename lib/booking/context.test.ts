/**
 * Booking context banner logic. Run with: npx tsx lib/booking/context.test.ts
 */
import { assert, finish } from '@/lib/security/test-setup';

function memStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); },
  };
}

async function main() {
  const c = await import('./context');
  const now = 1_800_000_000_000;
  const href = (t: string, d: string, h: string) =>
    '/patient/book?' + new URLSearchParams({ treatmentId: t, date: d, time: h }).toString();
  const sel = { treatmentId: 't1', name: 'Limpieza facial', date: '2025-12-30', time: '10:00' };
  const saved = () => {
    const s = memStorage();
    assert(c.saveBookingSelection(s, sel, now) === true, 'save ok');
    return s;
  };

  assert(c.formatSlotLine('2025-12-30', '10:00') === 'martes 30/12 a las 10:00', 'format weekday dd/mm');
  assert(c.formatSlotLine('2026-12-30', '09:05') === 'miércoles 30/12 a las 09:05', 'weekday 2026');
  assert(c.formatSlotLine('2026-02-30', '10:00') === null, 'invalid date');
  assert(c.formatSlotLine('2026-13-01', '10:00') === null, 'invalid month');
  assert(c.formatSlotLine('2025-12-30', '24:00') === null, 'invalid time 24:00');
  assert(c.formatSlotLine('2025-12-30', '9:00') === null, 'invalid time format');
  assert(c.formatSlotLine('2025-12-30', '10:60') === null, 'invalid minutes');

  const good = c.resolveBookingContext(href('t1', '2025-12-30', '10:00'), c.readBookingSelection(saved(), now));
  assert(good?.turnoLine === 'Turno: Limpieza facial · martes 30/12 a las 10:00', 'exact line: ' + good?.turnoLine);

  // no context
  assert(c.resolveBookingContext(null, null) === null, 'null redirect');
  assert(c.resolveBookingContext('/patient/profile', null) === null, 'other patient page');
  assert(c.resolveBookingContext('https://evil.com', null) === null, 'unsafe redirect');
  assert(c.resolveBookingContext('/dashboard/book', null) === null, 'wrong area');

  // generic banner (no Turno line)
  const stored = c.readBookingSelection(saved(), now);
  assert(c.resolveBookingContext(href('t1', '2026-02-30', '10:00'), stored)?.turnoLine === null, 'invalid date');
  assert(c.resolveBookingContext(href('t1', '2025-12-30', '25:00'), stored)?.turnoLine === null, 'invalid time');
  assert(c.resolveBookingContext(href('t1', '2025-12-30', '10:00'), null)?.turnoLine === null, 'missing treatment name');
  assert(c.resolveBookingContext(href('t2', '2025-12-30', '10:00'), stored)?.turnoLine === null, 'treatment mismatch');
  assert(c.resolveBookingContext(href('t1', '2025-12-31', '10:00'), stored)?.turnoLine === null, 'date mismatch');
  assert(c.resolveBookingContext(href('t1', '2025-12-30', '11:00'), stored)?.turnoLine === null, 'time mismatch');
  assert(c.resolveBookingContext('/patient/book', stored) !== null, 'bare book path → generic banner');
  assert(c.resolveBookingContext('/patient/book', stored)?.turnoLine === null, 'bare → no line');

  // expiry / garbage storage
  assert(c.readBookingSelection(saved(), now + c.BOOKING_SELECTION_TTL_MS) === null, 'expired');
  const bad = memStorage(); bad.setItem(c.BOOKING_SELECTION_KEY, '{nope');
  assert(c.readBookingSelection(bad, now) === null, 'garbage');
  const inj = memStorage(); inj.setItem(c.BOOKING_SELECTION_KEY, JSON.stringify({ treatmentId: 't1', name: 5, date: 'x', time: 'y', expiresAt: now + 10 }));
  assert(c.readBookingSelection(inj, now) === null, 'bad shape');
  assert(c.saveBookingSelection(null, sel, now) === false, 'null storage');
  assert(c.saveBookingSelection(memStorage(), { ...sel, date: '2026-02-30' }, now) === false, 'rejects invalid date');
  finish();
}
main();
