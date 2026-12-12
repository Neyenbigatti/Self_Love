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
  const { computeSlots } = await import('@/lib/availability/slots');
  const { and, eq, or } = await import('drizzle-orm');

  await db.run(`CREATE TABLE availability (
    id text PRIMARY KEY NOT NULL, professional_id text NOT NULL,
    day_of_week integer, specific_date text,
    start_time text NOT NULL, end_time text NOT NULL,
    is_available integer NOT NULL, type text NOT NULL DEFAULT 'regular', label text)`);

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
  assert(!avail(s).includes('14:00') && avail(s).includes('13:30') && !avail(s).includes('15:30') && avail(s).includes('16:00'), '90: 14:00 out, 13:30 in, 16:00 in');

  console.log('\nappointments');
  await reset(); await add('regular', '09:00', '12:00', 1, null);
  s = await run(30, [{ startTime: '10:00', endTime: '11:00' }]);
  assert(avail(s).join() === '09:00,09:30,11:00,11:30', 'appointments remove slots');

}

main()
  .catch((e) => { console.error(e); failed++; })
  .finally(() => {
    try { rmSync(dir, { recursive: true, force: true }); }
    catch { console.warn(`  (temp dir kept, file locked on Windows: ${dir})`); }
    console.log(`\n  ${passed}/${passed + failed} passed, ${failed} failed`);
    process.exit(failed > 0 ? 1 : 0);
  });