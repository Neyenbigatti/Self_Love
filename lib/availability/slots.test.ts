/**
 * Slots computation tests against a TEMP DB (rows read via drizzle, like the route).
 * Run with: npx tsx lib/availability/slots.test.ts
 */
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { pathToFileURL } from 'url';

const dir = mkdtempSync(join(tmpdir(), 'selflove-slots-'));
process.env.TURSO_DB_URL = pathToFileURL(join(dir, 'test.db')).href;
delete process.env.TURSO_AUTH_TOKEN;

let passed = 0;
let failed = 0;
function assert(c: boolean, label: string) {
  if (c) { console.log(`  ✅ ${label}`); passed++; } else { console.log(`  ❌ ${label}`); failed++; }
}

const DATE = '2030-01-07'; // Monday (dow 1)

async function main() {
  const { db } = await import('@/lib/db');
  const { availability } = await import('@/lib/db/schema');
  const { appointments } = await import('@/lib/db/schema');
  const { computeSlots } = await import('@/lib/availability/slots');
  const { checkBookable } = await import('@/lib/availability/booking');
  const { and, eq, or } = await import('drizzle-orm');

  await db.run(`CREATE TABLE availability (
    id text PRIMARY KEY NOT NULL, professional_id text NOT NULL,
    day_of_week integer, specific_date text,
    start_time text NOT NULL, end_time text NOT NULL,
    is_available integer NOT NULL, type text NOT NULL DEFAULT 'regular', label text)`);

  await db.run(`CREATE TABLE appointments (
    id text PRIMARY KEY NOT NULL, patient_id text NOT NULL, professional_id text NOT NULL,
    treatment_type text NOT NULL, treatment_type_id text, date text NOT NULL,
    start_time text NOT NULL, end_time text NOT NULL, status text NOT NULL, notes text,
    created_at text NOT NULL DEFAULT (datetime('now')))`);
  let an = 0;
  const addApt = (s: string, e: string) =>
    db.insert(appointments).values({ id: `a${++an}`, patientId: 'pt', professionalId: 'p', treatmentType: 'X',
      date: DATE, startTime: s, endTime: e, status: 'pending' } as never);
  const clearApts = () => db.run('DELETE FROM appointments');
  const endOf = (t: string, d: number) => {
    const m = Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) + d;
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  };
  const bookable = async (t: string, d: number) =>
    (await checkBookable(db, { professionalId: 'p', date: DATE, startTime: t, endTime: endOf(t, d) })) === null;
  const isAvail = (s: { time: string; available: boolean }[], t: string) => s.find((x) => x.time === t)?.available === true;

  let n = 0;
  const add = (type: 'regular' | 'break' | 'blocked', s: string, e: string, dow: number | null, date: string | null) =>
    db.insert(availability).values({ id: `r${++n}`, professionalId: 'p', dayOfWeek: dow, specificDate: date,
      startTime: s, endTime: e, isAvailable: true, type, label: null });
  const reset = () => db.run('DELETE FROM availability');
  const run = async (duration = 30, apts: { startTime: string; endTime: string }[] = []) => {
    const entries = await db.select().from(availability).where(and(eq(availability.professionalId, 'p'),
      or(eq(availability.dayOfWeek, 1), eq(availability.specificDate, DATE))));
    return computeSlots(entries, apts, DATE, duration);
  };
  const avail = (s: { time: string; available: boolean }[]) => s.filter((x) => x.available).map((x) => x.time);

  console.log('\nno blocked rows');
  await reset(); await add('regular', '09:00', '12:00', 1, null);
  assert(avail(await run()).join() === '09:00,09:30,10:00,10:30,11:00,11:30', 'unchanged');

  console.log('\nfull-day block');
  await add('blocked', '00:00', '23:59', null, DATE);
  assert((await run()).length === 0, 'full-day specificDate block -> []');

  console.log('\npartial specificDate block');
  await reset(); await add('regular', '09:00', '17:00', 1, null); await add('blocked', '15:00', '16:00', null, DATE);
  let s = await run();
  assert(s.length === 16, 'day not emptied');
  assert(avail(s).join() === '09:00,09:30,10:00,10:30,11:00,11:30,12:00,12:30,13:00,13:30,14:00,14:30,16:00,16:30', 'only 15:00,15:30 removed');

  console.log('\nweekly blocked + date partial');
  await add('blocked', '09:00', '10:00', 1, null);
  s = await run();
  assert(!avail(s).includes('09:00') && !avail(s).includes('09:30') && !avail(s).includes('15:00') && avail(s).includes('10:00') && avail(s).includes('16:00'), 'both removed, rest remain');

  console.log('\nduration at block edge');
  await reset(); await add('regular', '09:00', '17:00', 1, null); await add('blocked', '15:00', '16:00', null, DATE);
  s = await run(60);
  assert(!avail(s).includes('14:30') && !avail(s).includes('15:00') && !avail(s).includes('15:30') && avail(s).includes('14:00') && avail(s).includes('16:00'), '60: 14:30..15:30 out, 14:00 & 16:00 in');
  s = await run(90);
  assert(!avail(s).includes('14:00') && avail(s).includes('13:30') && !avail(s).includes('15:30') && !avail(s).includes('16:00') && avail(s).includes('16:30'), '90: 14:00 out, 13:30 in, 16:00 out (not last, overflows), 16:30 in (last slot)');

  console.log('\nappointments');
  await reset(); await add('regular', '09:00', '12:00', 1, null);
  s = await run(30, [{ startTime: '10:00', endTime: '11:00' }]);
  assert(avail(s).join() === '09:00,09:30,11:00,11:30', 'appointments remove slots');

  console.log('\nlast slot of tramo may overflow closing');
  await reset(); await add('regular', '09:00', '20:00', 1, null);
  for (const d of [60, 120]) {
    assert(isAvail(await run(d), '19:30'), `19:30 available with ${d} min`);
    assert(await bookable('19:30', d), `checkBookable 19:30 ${d} min -> null`);
  }
  assert(!isAvail(await run(120), '19:00'), '19:00 with 120 min unavailable (not last, overflows)');
  assert(!(await bookable('19:00', 120)), 'checkBookable 19:00 120 min -> message');
  assert(isAvail(await run(60), '19:00'), '19:00 with 60 min fits');
  assert(avail(await run(30)).length === 22, '30 min unchanged');

  console.log('\nlast slot of each tramo');
  await reset(); await add('regular', '09:00', '13:00', 1, null); await add('regular', '15:00', '20:00', 1, null);
  s = await run(120);
  assert(isAvail(s, '12:30') && isAvail(s, '19:30'), '12:30 and 19:30 available with 120');
  assert(!isAvail(s, '12:00') && !isAvail(s, '19:00'), '12:00 and 19:00 unavailable with 120');
  assert(await bookable('12:30', 120) && !(await bookable('12:00', 120)), 'checkBookable agrees');

  console.log('\ncontiguous rows are one tramo');
  await reset(); await add('regular', '09:00', '12:00', 1, null); await add('regular', '12:00', '18:00', 1, null);
  s = await run(60);
  assert(isAvail(s, '11:30'), '11:30 with 60 fits merged tramo');
  s = await run(120);
  assert(isAvail(s, '17:30'), '17:30 with 120 is last slot');
  assert(!isAvail(s, '17:00'), '17:00 with 120 unavailable');
  assert(await bookable('11:30', 60) && await bookable('17:30', 120), 'checkBookable agrees');

  console.log('\noverflow still blocked by overlaps');
  await reset(); await add('regular', '09:00', '20:00', 1, null);
  await addApt('20:00', '20:30');
  assert(!isAvail(await run(60, [{ startTime: '20:00', endTime: '20:30' }]), '19:30'), '19:30/60 overlaps appointment at 20:00');
  assert(!(await bookable('19:30', 60)), 'checkBookable rejects overflow into appointment');
  await clearApts(); await addApt('19:30', '20:00');
  assert(!isAvail(await run(60, [{ startTime: '19:30', endTime: '20:00' }]), '19:00'), '19:00/60 overlaps booked 19:30');
  await clearApts(); await add('blocked', '20:00', '21:00', null, DATE);
  assert(!isAvail(await run(60), '19:30') && !(await bookable('19:30', 60)), 'date block over overflow -> unavailable');
  assert(isAvail(await run(30), '19:30'), '30 min still available before block');

  console.log('\nagreement computeSlots vs checkBookable');
  const configs: [string, [string, string][], [string, string][], [string, string][]][] = [
    ['single', [['09:00', '20:00']], [], [['19:30', '20:00']]],
    ['two tramos', [['09:00', '13:00'], ['15:00', '20:00']], [['11:00', '11:30']], [['16:00', '17:00']]],
    ['contiguous', [['09:00', '12:00'], ['12:00', '18:00']], [], [['14:00', '14:30']]],
  ];
  for (const [name, regs, breaks, apts] of configs) {
    await reset(); await clearApts();
    for (const [a, b] of regs) await add('regular', a, b, 1, null);
    for (const [a, b] of breaks) await add('break', a, b, 1, null);
    for (const [a, b] of apts) await addApt(a, b);
    let ok = true;
    for (const d of [30, 60, 90, 120]) {
      for (const slot of await run(d, apts.map(([a, b]) => ({ startTime: a, endTime: b })))) {
        if (slot.available !== (await bookable(slot.time, d))) { ok = false; console.log(`    mismatch ${name} ${slot.time} ${d}`); }
      }
    }
    assert(ok, `agreement: ${name}`);
  }

}

main()
  .catch((e) => { console.error(e); failed++; })
  .finally(() => {
    try { rmSync(dir, { recursive: true, force: true }); }
    catch { console.warn(`  (temp dir kept, file locked on Windows: ${dir})`); }
    console.log(`\n  ${passed}/${passed + failed} passed, ${failed} failed`);
    process.exit(failed > 0 ? 1 : 0);
  });