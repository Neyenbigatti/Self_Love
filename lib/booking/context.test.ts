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

  assert(c.BOOKING_PICKER_ID === 'reservar', 'picker id');
  assert(c.BOOKING_PICKER_HREF === '/#reservar', 'picker href');
  assert(c.formatSlotLine('2025-12-30', '10:00') === 'Martes 30/12 · 10:00 hs', 'format weekday dd/mm');
  assert(c.formatSlotLine('2026-12-30', '09:05') === 'Miércoles 30/12 · 09:05 hs', 'weekday 2026');
  assert(c.formatSlotLine('2026-02-30', '10:00') === null, 'invalid date');
  assert(c.formatSlotLine('2026-13-01', '10:00') === null, 'invalid month');
  assert(c.formatSlotLine('2025-12-30', '24:00') === null, 'invalid time 24:00');
  assert(c.formatSlotLine('2025-12-30', '9:00') === null, 'invalid time format');
  assert(c.formatSlotLine('2025-12-30', '10:60') === null, 'invalid minutes');

  const good = c.resolveBookingContext(href('t1', '2025-12-30', '10:00'), c.readBookingSelection(saved(), now));
  assert(
    good?.summary?.name === 'Limpieza facial' && good.summary.slotLine === 'Martes 30/12 · 10:00 hs',
    'exact summary: ' + JSON.stringify(good),
  );
  assert(c.formatSlotLine('2026-12-28', '08:00') === 'Lunes 28/12 · 08:00 hs', 'lunes 2026-12-28');

  // no context
  assert(c.resolveBookingContext(null, null) === null, 'null redirect');
  assert(c.resolveBookingContext('/patient/profile', null) === null, 'other patient page');
  assert(c.resolveBookingContext('https://evil.com', null) === null, 'unsafe redirect');
  assert(c.resolveBookingContext('/dashboard/book', null) === null, 'wrong area');

  // generic banner (no Turno line)
  const stored = c.readBookingSelection(saved(), now);
  assert(c.resolveBookingContext(href('t1', '2026-02-30', '10:00'), stored)?.summary === null, 'invalid date');
  assert(c.resolveBookingContext(href('t1', '2025-12-30', '25:00'), stored)?.summary === null, 'invalid time');
  assert(c.resolveBookingContext(href('t1', '2025-12-30', '10:00'), null)?.summary === null, 'missing treatment name');
  assert(c.resolveBookingContext(href('t2', '2025-12-30', '10:00'), stored)?.summary === null, 'treatment mismatch');
  assert(c.resolveBookingContext(href('t1', '2025-12-31', '10:00'), stored)?.summary === null, 'date mismatch');
  assert(c.resolveBookingContext(href('t1', '2025-12-30', '11:00'), stored)?.summary === null, 'time mismatch');
  assert(c.resolveBookingContext('/patient/book', stored) !== null, 'bare book path → generic banner');
  assert(c.resolveBookingContext('/patient/book', stored)?.summary === null, 'bare → no line');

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
