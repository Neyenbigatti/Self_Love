/**
 * Tests for PUT /api/availability/day core (replaceDay) against a TEMP DB.
 * Run with: npx tsx app/api/availability/day/route.test.ts
 */
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { pathToFileURL } from 'url';

const dir = mkdtempSync(join(tmpdir(), 'selflove-day-'));
process.env.TURSO_DB_URL = pathToFileURL(join(dir, 'test.db')).href;
delete process.env.TURSO_AUTH_TOKEN;

let passed = 0;
let failed = 0;
function assert(c: boolean, label: string) {
  if (c) { console.log(`  ✅ ${label}`); passed++; }
  else { console.log(`  ❌ ${label}`); failed++; }
}

const pro = { id: 'pro1', role: 'professional' } as never;
const other = { id: 'pro2', role: 'professional' } as never;
const client = { id: 'c1', role: 'client' } as never;

async function main() {
  const { db } = await import('@/lib/db');
  const { availability } = await import('@/lib/db/schema');
  const { replaceDay, hasDayOverlaps } = await import('@/lib/availability/day');
  const { replaceDaySchema } = await import('@/lib/api/validators/availability');
  const { and, eq } = await import('drizzle-orm');

  await db.run(`CREATE TABLE availability (
    id text PRIMARY KEY NOT NULL, professional_id text NOT NULL,
    day_of_week integer, specific_date text,
    start_time text NOT NULL, end_time text NOT NULL,
    is_available integer NOT NULL, type text NOT NULL DEFAULT 'regular', label text)`);
  await db.run(`CREATE TRIGGER boom BEFORE INSERT ON availability
    WHEN NEW.label = 'BOOM' BEGIN SELECT RAISE(ABORT, 'boom'); END`);

  const all = () => db.select().from(availability).orderBy(availability.id);
  const R = (s: string, e: string, extra = {}) => ({ startTime: s, endTime: e, type: 'regular', ...extra });

  // seed: pro1 Monday(1) + Tuesday(2), pro1 specific date, pro2 Monday
  const seed = (id: string, p: string, dow: number | null, date: string | null) =>
    db.insert(availability).values({ id, professionalId: p, dayOfWeek: dow, specificDate: date,
      startTime: '09:00', endTime: '10:00', isAvailable: true, type: 'regular', label: null });
  await seed('m1', 'pro1', 1, null);
  await seed('t1', 'pro1', 2, null);
  await seed('d1', 'pro1', null, '2030-01-07');
  await seed('o1', 'pro2', 1, null);

  console.log('\nvalidator / overlap');
  assert(replaceDaySchema.safeParse({ dayOfWeek: 1, intervals: [] }).success, 'empty intervals valid');
  assert(!replaceDaySchema.safeParse({ dayOfWeek: 7, intervals: [] }).success, 'dayOfWeek 7 invalid');
  assert(!replaceDaySchema.safeParse({ dayOfWeek: 1, intervals: [R('9:00', '10:00')] }).success, 'bad HH:mm invalid');
  assert(replaceDaySchema.safeParse({ dayOfWeek: 1, intervals: [{ ...R('09:00', '10:00'), type: 'blocked' }] }).success, 'type blocked valid');
  assert(!replaceDaySchema.safeParse({ dayOfWeek: 1, intervals: [{ ...R('09:00', '10:00'), type: 'other' }] }).success, 'unknown type invalid');
  assert(!replaceDaySchema.safeParse({ dayOfWeek: 1, intervals: [R('10:00', '10:00')] }).success, 'start == end invalid');
  assert(hasDayOverlaps(1, [R('09:00', '12:00'), R('11:00', '13:00')] as never), 'overlap detected');
  assert(!hasDayOverlaps(1, [R('09:00', '12:00'), R('12:00', '13:00')] as never), 'adjacent ok');

  console.log('\nauth');
  const before = JSON.stringify(await all());
  let res = await replaceDay(null, { dayOfWeek: 1, intervals: [] }, db);
  assert(res.status === 401 && (await res.json()).error === 'No autorizado', 'no session → 401');
  res = await replaceDay(client, { dayOfWeek: 1, intervals: [] }, db);
  assert(res.status === 403 && (await res.json()).error === 'Acceso denegado', 'client → 403');
  assert(JSON.stringify(await all()) === before, 'auth failures leave data unchanged');

  console.log('\nrejections leave data unchanged');
  res = await replaceDay(pro, { dayOfWeek: 1, intervals: [R('09:00', '12:00'), R('11:00', '13:00')] }, db);
  assert(res.status === 409 && (await res.json()).error === 'Los intervalos se superponen entre sí', 'overlap → 409 Spanish');
  res = await replaceDay(pro, { dayOfWeek: 1, intervals: [R('12:00', '11:00')] }, db);
  assert(res.status === 400 && (await res.json()).error === 'La hora de inicio debe ser anterior a la hora de fin', 'start>=end → 400 Spanish');
  res = await replaceDay(pro, { dayOfWeek: 9, intervals: [] }, db);
  assert(res.status === 400, 'invalid dayOfWeek → 400');
  assert(JSON.stringify(await all()) === before, 'validation/overlap failures leave data unchanged');

  console.log('\ntransaction rollback');
  res = await replaceDay(pro, { dayOfWeek: 1, intervals: [R('08:00', '09:00'), R('10:00', '11:00', { label: 'BOOM' })] }, db);
  assert(res.status === 500, 'insert failure → 500');
  assert(JSON.stringify(await all()) === before, 'delete rolled back after insert failure');

  console.log('\nsuccess');
  res = await replaceDay(pro, { dayOfWeek: 1, intervals: [
    R('14:00', '18:00'),
    { startTime: '12:00', endTime: '13:00', type: 'break', label: 'Almuerzo' },
    R('09:00', '12:00'),
  ] }, db);
  const body = await res.json();
  assert(res.status === 200, 'replace → 200');
  assert(body.availability.map((r: { startTime: string }) => r.startTime).join() === '09:00,12:00,14:00', 'sorted by startTime');
  const brk = body.availability[1];
  assert(brk.type === 'break' && brk.isAvailable === true && brk.label === 'Almuerzo' && brk.dayOfWeek === 1 && brk.specificDate === null, 'break stored like POST');
  assert(new Set(body.availability.map((r: { id: string }) => r.id)).size === 3 && !body.availability.some((r: { id: string }) => r.id === 'm1'), 'new unique ids');
  const rows = await all();
  assert(rows.filter((r) => r.professionalId === 'pro1' && r.dayOfWeek === 1).length === 3, 'Monday has 3 rows');
  assert(rows.some((r) => r.id === 't1') && rows.some((r) => r.id === 'd1') && rows.some((r) => r.id === 'o1'), 'other days, specific date and other professional untouched');

  console.log('\nblocked rows preserved');
  res = await replaceDay(pro, { dayOfWeek: 1, intervals: [
    R('09:00', '12:00'),
    { startTime: '12:00', endTime: '13:00', type: 'blocked', label: 'Bloqueo' },
  ] }, db);
  const bb = await res.json();
  const blk = bb.availability[1];
  assert(res.status === 200 && blk.type === 'blocked' && blk.isAvailable === false && blk.label === 'Bloqueo', 'blocked stored with isAvailable=false like POST');
  assert(bb.availability[0].type === 'regular' && bb.availability[0].isAvailable === true, 'regular still isAvailable=true');
  res = await replaceDay(pro, { dayOfWeek: 1, intervals: [
    R('09:00', '12:00'), R('14:00', '18:00'), { startTime: '12:00', endTime: '13:00', type: 'break', label: 'Almuerzo' },
  ] }, db);
  assert(res.status === 200, 'break still isAvailable=true after blocked replaced');

  console.log('\nclear day');
  res = await replaceDay(pro, { dayOfWeek: 1, intervals: [] }, db);
  assert(res.status === 200 && (await res.json()).availability.length === 0, 'empty clears → 200 []');
  const left = await db.select().from(availability).where(and(eq(availability.professionalId, 'pro1'), eq(availability.dayOfWeek, 1)));
  assert(left.length === 0, 'Monday cleared');
  assert((await all()).length === 3, 'only t1, d1, o1 remain');
  void other;
}

main()
  .catch((e) => { console.error(e); failed++; })
  .finally(() => {
    try { rmSync(dir, { recursive: true, force: true }); }
    catch { console.warn(`  (temp dir kept, file locked on Windows: ${dir})`); }
    console.log(`\n  ${passed}/${passed + failed} passed, ${failed} failed`);
    process.exit(failed > 0 ? 1 : 0);
  });
