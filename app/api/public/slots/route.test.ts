export {};
/**
 * GET /api/public/slots: unauthenticated, free slots only, rate-limited.
 * Temp DB with real migrations. Run with: npx tsx app/api/public/slots/route.test.ts
 */
import { assert, finish } from '@/lib/security/test-setup';
import { join } from 'path';

async function main() {
  const { db } = await import('@/lib/db');
  const { users, availability, appointments, treatmentTypes } = await import('@/lib/db/schema');
  const { migrate } = await import('drizzle-orm/libsql/migrator');
  const { clinicNow, meetsLeadTime } = await import('@/lib/availability/now');
  const { BOOKING_WINDOW_DAYS } = await import('@/lib/constants');
  const { RATE_LIMITS } = await import('@/lib/security/rate-limit');
  const { GET } = await import('./route');
  await migrate(db, { migrationsFolder: join(process.cwd(), 'lib/db/migrations') });

  const addDays = (date: string, n: number) => {
    const [y, m, d] = date.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
  };
  const today = clinicNow().today;
  const d1 = addDays(today, 1);
  const d2 = addDays(today, 2);

  const mk = (id: string, role: 'patient' | 'professional') =>
    ({ id, email: `${id}@t.com`, passwordHash: 'x', name: `Secret ${id}`, role, emailVerified: true });
  await db.insert(users).values([mk('pro', 'professional'), mk('pat', 'patient')]);
  for (let dow = 0; dow < 7; dow++) {
    await db.insert(availability).values({
      id: `a${dow}`, professionalId: 'pro', dayOfWeek: dow, specificDate: null,
      startTime: '08:00', endTime: '12:00', isAvailable: true, type: 'regular', label: null,
    });
  }
  await db.insert(availability).values({
    id: 'blk', professionalId: 'pro', dayOfWeek: null, specificDate: d2,
    startTime: '00:00', endTime: '23:59', isAvailable: false, type: 'blocked', label: 'secret-label',
  });
  await db.insert(treatmentTypes).values([
    { id: 't60', professionalId: 'pro', name: 'Limpieza', duration: 60, isActive: true },
    { id: 'toff', professionalId: 'pro', name: 'Oculto', duration: 30, isActive: false },
  ]);
  await db.insert(appointments).values([
    { id: 'ap1', patientId: 'pat', professionalId: 'pro', treatmentType: 'Limpieza', date: d1, startTime: '09:00', endTime: '10:00', status: 'confirmed', notes: 'secret-note' },
    { id: 'ap2', patientId: 'pat', professionalId: 'pro', treatmentType: 'Limpieza', date: d1, startTime: '10:00', endTime: '11:00', status: 'cancelled' },
  ] as never);

  let n = 0;
  const get = (qs: string, ip = `10.0.0.${++n}`) =>
    GET(new Request(`http://localhost/api/public/slots${qs}`, { headers: { 'x-forwarded-for': ip } }));
  type Day = { date: string; times: string[] };

  console.log('\nfree slots only (no session at all)');
  let res = await get(`?treatmentId=t60&from=${d1}`);
  let json = await res.json();
  assert(res.status === 200, `200 without auth (got ${res.status})`);
  const day1: Day | undefined = json.days.find((d: Day) => d.date === d1);
  assert(!!day1 && !day1.times.includes('09:00'), 'taken slot 09:00 absent');
  assert(!!day1 && !day1.times.includes('08:30'), '08:30 (60 min overlaps taken 09:00) absent');
  assert(!!day1 && day1.times.includes('08:00') && day1.times.includes('10:00'), 'free 08:00 and 10:00 (cancelled does not block) present');
  assert(!!day1 && !day1.times.includes('12:00') && day1.times.includes('11:00'), '11:00 present, 12:00 (past the tramo) absent');
  assert(!json.days.some((d: Day) => d.date === d2), 'fully blocked day omitted');
  assert(json.days.every((d: Day) => d.times.length > 0), 'days without free times omitted');

  console.log('\nresponse shape: no patient/appointment data');
  assert(Object.keys(json).sort().join() === 'days,from,to,treatmentId', `top-level keys: ${Object.keys(json).sort().join()}`);
  assert(json.days.every((d: Day) => Object.keys(d).sort().join() === 'date,times'), 'day keys exactly date,times');
  const raw = JSON.stringify(json);
  assert(!/ap1|ap2|pat|secret|Secret|notes|professionalId|pro"/.test(raw), 'no ids/names/notes/professional in body');

  console.log('\nlead time');
  res = await get(`?treatmentId=t60&from=${today}`);
  json = await res.json();
  const now = clinicNow();
  const todayDay: Day | undefined = json.days.find((d: Day) => d.date === today);
  assert(res.status === 200 && (!todayDay || todayDay.times.every((t) => meetsLeadTime(today, t, now))), 'today: nothing earlier than now+60 min');

  console.log('\nrange bound / defaults');
  res = await get('?treatmentId=t60');
  json = await res.json();
  assert(res.status === 200 && json.from === today && json.to === addDays(today, 13), `default from today, 14 days (${json.from}..${json.to})`);
  assert(json.days.every((d: Day) => d.date >= json.from && d.date <= json.to), 'days within range');
  res = await get(`?treatmentId=t60&from=${addDays(today, -5)}`);
  json = await res.json();
  assert(res.status === 200 && json.from === today, 'past from clamped to today');
  res = await get(`?treatmentId=t60&from=${addDays(today, 365)}`);
  assert(res.status === 400, 'from beyond booking window → 400');

  console.log('\nbooking window boundary (validators: date > startOfDay(today)+60 is rejected → last bookable = today+59)');
  const lastDay = addDays(today, BOOKING_WINDOW_DAYS - 1);
  res = await get(`?treatmentId=t60&from=${lastDay}`);
  json = await res.json();
  assert(res.status === 200 && json.from === lastDay && json.to === lastDay, `from = last bookable day → 200, to clamped (${json.from}..${json.to})`);
  assert(json.days.length === 1 && json.days[0].date === lastDay, 'only the last bookable day is offered');
  res = await get(`?treatmentId=t60&from=${addDays(today, BOOKING_WINDOW_DAYS)}`);
  assert(res.status === 400, 'from = one past the last bookable day → 400');
  res = await get(`?treatmentId=t60&from=${addDays(today, BOOKING_WINDOW_DAYS - 5)}`);
  json = await res.json();
  assert(res.status === 200 && json.to === lastDay && json.days.every((d: Day) => d.date <= lastDay), `near the edge: to clamped to ${lastDay}, no day past the window (to=${json.to})`);

  console.log('\nvalidation');
  res = await get('');
  json = await res.json();
  assert(res.status === 400 && json.error === 'El tratamiento es obligatorio', `missing treatmentId → 400 (${json.error})`);
  res = await get('?treatmentId=nope');
  json = await res.json();
  assert(res.status === 404 && json.error === 'Tratamiento no encontrado', `unknown → 404 (${res.status} ${json.error})`);
  res = await get('?treatmentId=toff');
  assert(res.status === 404, 'inactive treatment → 404');
  for (const bad of ['2030-02-31', 'mañana', '2030-1-1']) {
    res = await get(`?treatmentId=t60&from=${bad}`);
    json = await res.json();
    assert(res.status === 400 && json.error === 'La fecha debe tener el formato AAAA-MM-DD', `bad from "${bad}" → 400`);
  }

  console.log('\nrate limit');
  const ip = '203.0.113.9';
  let last = 200;
  for (let i = 0; i < RATE_LIMITS.publicSlotsIp.limit; i++) last = (await get(`?treatmentId=t60`, ip)).status;
  assert(last === 200, 'requests up to the limit allowed');
  res = await get(`?treatmentId=t60`, ip);
  json = await res.json();
  assert(res.status === 429 && typeof json.error === 'string' && Number(res.headers.get('Retry-After')) > 0, '429 with Retry-After over the limit');
  res = await get(`?treatmentId=t60`, '203.0.113.10');
  assert(res.status === 200, 'other IP unaffected');
  res = await get(`?treatmentId=t60`, 'evil, 203.0.113.11');
  assert(res.status === 200, 'rightmost XFF is the key (spoofed left entry ignored)');
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => finish());
