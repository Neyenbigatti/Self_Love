/**
 * Tests for PUT /api/availability/dates core (replaceDates) against a TEMP DB.
 * Run with: npx tsx app/api/availability/dates/route.test.ts
 */
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { pathToFileURL } from 'url';

const dir = mkdtempSync(join(tmpdir(), 'selflove-dates-'));
process.env.TURSO_DB_URL = pathToFileURL(join(dir, 'test.db')).href;
delete process.env.TURSO_AUTH_TOKEN;

let passed = 0;
let failed = 0;
function assert(c: boolean, label: string) {
  if (c) { console.log(`  ✅ ${label}`); passed++; }
  else { console.log(`  ❌ ${label}`); failed++; }
}

const pro = { id: 'pro1', role: 'professional' } as never;
const client = { id: 'c1', role: 'client' } as never;

function localDate(offsetDays: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

async function main() {
  const { db } = await import('@/lib/db');
  const { availability } = await import('@/lib/db/schema');
  const { replaceDates, DATES_OVERLAP_MESSAGE } = await import('@/lib/availability/dates');
  const { replaceDatesSchema } = await import('@/lib/api/validators/availability');
  const { and, eq } = await import('drizzle-orm');

  await db.run(`CREATE TABLE availability (
    id text PRIMARY KEY NOT NULL, professional_id text NOT NULL,
    day_of_week integer, specific_date text,
    start_time text NOT NULL, end_time text NOT NULL,
    is_available integer NOT NULL, type text NOT NULL DEFAULT 'regular', label text)`);
  await db.run(`CREATE TRIGGER boom BEFORE INSERT ON availability
    WHEN NEW.label = 'BOOM' BEGIN SELECT RAISE(ABORT, 'boom'); END`);

  const all = () => db.select().from(availability).orderBy(availability.id);
  const FULL = { startTime: '00:00', endTime: '23:59', type: 'blocked' };
  const R = (s: string, e: string, extra = {}) => ({ startTime: s, endTime: e, type: 'regular', ...extra });

  const D1 = localDate(5);
  const D2 = localDate(6);
  const D3 = localDate(7);
  const TODAY = localDate(0);
  const YESTERDAY = localDate(-1);

  const seed = (id: string, p: string, dow: number | null, date: string | null, start = '09:00') =>
    db.insert(availability).values({ id, professionalId: p, dayOfWeek: dow, specificDate: date,
      startTime: start, endTime: '10:00', isAvailable: true, type: 'regular', label: null });
  await seed('w1', 'pro1', 1, null);
  await seed('d1a', 'pro1', null, D1, '09:00');
  await seed('d1b', 'pro1', null, D1, '11:00');
  await seed('d3', 'pro1', null, D3);
  await seed('o1', 'pro2', null, D1);

  console.log('\nvalidator');
  const ok = (b: unknown) => replaceDatesSchema.safeParse(b).success;
  assert(ok({ dates: [D1], intervals: [] }), 'empty intervals valid');
  assert(ok({ dates: [TODAY], intervals: [FULL] }), 'today valid');
  assert(!ok({ dates: [], intervals: [] }), 'empty dates invalid');
  assert(!ok({ dates: [YESTERDAY], intervals: [] }), 'past date invalid');
  assert(!ok({ dates: [D1, D1], intervals: [] }), 'duplicate dates invalid');
  assert(!ok({ dates: ['2999-02-31'], intervals: [] }), 'impossible calendar date invalid');
  assert(!ok({ dates: ['5/5/2030'], intervals: [] }), 'bad format invalid');
  const ninety = Array.from({ length: 90 }, (_, i) => localDate(i));
  assert(ok({ dates: ninety, intervals: [] }), '90 dates valid');
  assert(!ok({ dates: [...ninety, localDate(90)], intervals: [] }), '91 dates invalid');
  assert(!ok({ dates: [D1], intervals: [R('10:00', '10:00')] }), 'start == end invalid');
  assert(!ok({ dates: [D1], intervals: [{ ...R('09:00', '10:00'), type: 'x' }] }), 'unknown type invalid');

  console.log('\nauth');
  const before = JSON.stringify(await all());
  let res = await replaceDates(null, { dates: [D1], intervals: [] }, db);
  assert(res.status === 401 && (await res.json()).error === 'No autorizado', 'no session → 401');
  res = await replaceDates(client, { dates: [D1], intervals: [] }, db);
  assert(res.status === 403 && (await res.json()).error === 'Acceso denegado', 'client → 403');
  assert(JSON.stringify(await all()) === before, 'auth failures leave data unchanged');

  console.log('\nrejections leave data unchanged');
  res = await replaceDates(pro, { dates: [D1], intervals: [R('09:00', '12:00'), R('11:00', '13:00')] }, db);
  assert(res.status === 409 && (await res.json()).error === DATES_OVERLAP_MESSAGE
    && DATES_OVERLAP_MESSAGE === 'Los intervalos se superponen entre sí', 'overlap → 409 Spanish');
  res = await replaceDates(pro, { dates: [D1], intervals: [R('12:00', '11:00')] }, db);
  assert(res.status === 400 && (await res.json()).error === 'La hora de inicio debe ser anterior a la hora de fin', 'start>=end → 400 Spanish');
  res = await replaceDates(pro, { dates: [YESTERDAY], intervals: [FULL] }, db);
  assert(res.status === 400 && (await res.json()).error === 'No se pueden modificar fechas pasadas', 'past date → 400 Spanish');
  res = await replaceDates(pro, { dates: [D1, D1], intervals: [FULL] }, db);
  assert(res.status === 400 && (await res.json()).error === 'Las fechas no pueden repetirse', 'duplicate → 400 Spanish');
  res = await replaceDates(pro, { dates: [], intervals: [FULL] }, db);
  assert(res.status === 400 && (await res.json()).error === 'Seleccioná al menos una fecha', 'no dates → 400 Spanish');
  res = await replaceDates(pro, { dates: [...ninety, localDate(90)], intervals: [] }, db);
  assert(res.status === 400 && (await res.json()).error === 'Podés modificar hasta 90 fechas a la vez', '>90 → 400 Spanish');
  assert(JSON.stringify(await all()) === before, 'validation/overlap failures leave data unchanged');

  console.log('\ntransaction rollback');
  res = await replaceDates(pro, { dates: [D1, D2], intervals: [R('08:00', '09:00'), R('10:00', '11:00', { label: 'BOOM' })] }, db);
  assert(res.status === 500, 'insert failure → 500');
  assert(JSON.stringify(await all()) === before, 'deletes and earlier inserts rolled back');

  console.log('\nfull-day block over range (replace semantics)');
  res = await replaceDates(pro, { dates: [D2, D1], intervals: [{ ...FULL, label: 'Feriado' }] }, db);
  let body = await res.json();
  assert(res.status === 200, 'block → 200');
  assert(body.availability.length === 2 && body.availability[0].specificDate === D1 && body.availability[1].specificDate === D2, 'one row per date, sorted by date');
  const b0 = body.availability[0];
  assert(b0.type === 'blocked' && b0.isAvailable === false && b0.dayOfWeek === null && b0.startTime === '00:00' && b0.endTime === '23:59' && b0.label === 'Feriado' && b0.professionalId === 'pro1', 'full-day blocked row shape like POST');
  assert(new Set(body.availability.map((r: { id: string }) => r.id)).size === 2, 'unique ids');
  let rows = await all();
  assert(!rows.some((r) => r.id === 'd1a' || r.id === 'd1b'), 'previous D1 rows replaced');
  assert(rows.some((r) => r.id === 'w1'), 'weekly row untouched');
  assert(rows.some((r) => r.id === 'd3'), 'other date untouched');
  assert(rows.some((r) => r.id === 'o1'), 'other professional same date untouched');
  assert(rows.length === 5, 'row count: w1, d3, o1 + 2 new');

  console.log('\npartial intervals');
  res = await replaceDates(pro, { dates: [D1], intervals: [
    { startTime: '15:00', endTime: '16:00', type: 'blocked', label: 'Capacitación' },
    { startTime: '09:00', endTime: '12:00', type: 'regular' },
    { startTime: '12:00', endTime: '13:00', type: 'break' },
  ] }, db);
  body = await res.json();
  assert(res.status === 200 && body.availability.map((r: { startTime: string }) => r.startTime).join() === '09:00,12:00,15:00', 'sorted by startTime');
  assert(body.availability[1].type === 'break' && body.availability[1].isAvailable === true && body.availability[1].label === null, 'break isAvailable=true');
  assert(body.availability[2].isAvailable === false && body.availability[2].label === 'Capacitación', 'blocked isAvailable=false');
  assert((await all()).filter((r) => r.specificDate === D1 && r.professionalId === 'pro1').length === 3, 'D1 replaced with 3 rows');
  assert((await all()).filter((r) => r.specificDate === D2).length === 1, 'D2 untouched by D1-only request');

  console.log('\nclear dates');
  res = await replaceDates(pro, { dates: [D1, D2], intervals: [] }, db);
  assert(res.status === 200 && (await res.json()).availability.length === 0, 'empty clears → 200 []');
  rows = await all();
  assert(rows.filter((r) => r.professionalId === 'pro1' && (r.specificDate === D1 || r.specificDate === D2)).length === 0, 'D1 and D2 cleared');
  assert(rows.map((r) => r.id).sort().join() === 'd3,o1,w1', 'only d3, o1, w1 remain');
  void and; void eq;
}

main()
  .catch((e) => { console.error(e); failed++; })
  .finally(() => {
    try { rmSync(dir, { recursive: true, force: true }); }
    catch { console.warn(`  (temp dir kept, file locked on Windows: ${dir})`); }
    console.log(`\n  ${passed}/${passed + failed} passed, ${failed} failed`);
    process.exit(failed > 0 ? 1 : 0);
  });
