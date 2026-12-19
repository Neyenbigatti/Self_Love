export {};
/**
 * GET /api/availability/slots: patients always get the clinic professional's slots.
 * Temp DB with real migrations. Run with: npx tsx app/api/availability/slots/route.test.ts
 */
import { assert, finish } from '@/lib/security/test-setup';
import { join } from 'path';
import Module from 'module';

let currentCookie: string | null = null;
const nextHeadersPath = require.resolve('next/headers');
const stub = new Module(nextHeadersPath);
stub.filename = nextHeadersPath;
stub.loaded = true;
stub.exports = {
  cookies: async () => ({
    get: (n: string) => (n === 'session' && currentCookie ? { value: currentCookie } : undefined),
  }),
};
require.cache[nextHeadersPath] = stub;

async function main() {
  const { db } = await import('@/lib/db');
  const { users, availability } = await import('@/lib/db/schema');
  const { migrate } = await import('drizzle-orm/libsql/migrator');
  const { createToken } = await import('@/lib/auth');
  const { GET } = await import('./route');
  await migrate(db, { migrationsFolder: join(process.cwd(), 'lib/db/migrations') });

  const mk = (id: string, role: 'patient' | 'professional') =>
    ({ id, email: `${id}@t.com`, passwordHash: 'x', name: id, role, emailVerified: true });
  await db.insert(users).values([mk('pro', 'professional'), mk('pat', 'patient'), mk('pat2', 'patient')]);
  // pro: 09:00-10:00 (2 slots); pat2 (a non-professional): 09:00-12:00
  for (let dow = 0; dow < 7; dow++) {
    await db.insert(availability).values([
      { id: `p${dow}`, professionalId: 'pro', dayOfWeek: dow, specificDate: null, startTime: '09:00', endTime: '10:00', isAvailable: true, type: 'regular', label: null },
      { id: `q${dow}`, professionalId: 'pat2', dayOfWeek: dow, specificDate: null, startTime: '09:00', endTime: '12:00', isAvailable: true, type: 'regular', label: null },
    ]);
  }

  const as = async (id: 'pro' | 'pat') => {
    currentCookie = await createToken({ sub: id, role: id === 'pro' ? 'professional' : 'patient', sessionVersion: 0 });
  };
  const get = (qs: string) => GET(new Request(`http://localhost/api/availability/slots${qs}`));
  const date = '2030-01-15';

  console.log('\npatient');
  await as('pat');
  let res = await get(`?date=${date}`);
  let json = await res.json();
  assert(res.status === 200 && json.slots.length === 2 && json.professionalId === 'pro', 'no professionalId → 200, clinic professional slots');
  res = await get(`?date=${date}&professionalId=pat2`);
  json = await res.json();
  assert(res.status === 200 && json.slots.length === 2 && json.professionalId === 'pro', 'other professionalId ignored');
  res = await get('');
  assert(res.status === 400, 'missing date still → 400');

  console.log('\nlead time (patient only)');
  const { clinicNow, meetsLeadTime } = await import('@/lib/availability/now');
  const nowC = clinicNow();
  const [ty, tm, td] = nowC.today.split('-').map(Number);
  const yday = new Date(Date.UTC(ty, tm - 1, td - 1)).toISOString().slice(0, 10);
  await as('pat');
  res = await get(`?date=${yday}`);
  json = await res.json();
  assert(res.status === 200 && json.slots.length === 0, 'patient: past date → no slots');
  res = await get(`?date=${nowC.today}`);
  json = await res.json();
  assert(
    res.status === 200 && json.slots.every((s: { time: string }) => meetsLeadTime(nowC.today, s.time, clinicNow())),
    'patient: today has no slots earlier than now+60min',
  );
  await as('pro');
  res = await get(`?date=${yday}`);
  json = await res.json();
  assert(res.status === 200 && json.slots.length === 2, 'professional: past date still lists slots');

  console.log('\nprofessional unchanged');
  await as('pro');
  res = await get(`?date=${date}&professionalId=pat2`);
  json = await res.json();
  assert(res.status === 200 && json.slots.length === 6 && json.professionalId === 'pat2', 'professional with explicit professionalId unchanged');
  res = await get(`?date=${date}`);
  json = await res.json();
  assert(res.status === 200 && json.professionalId === 'pro' && json.slots.length === 2, 'professional without professionalId → own id');

  console.log('\nno professional configured');
  const { eq } = await import('drizzle-orm');
  await db.update(users).set({ role: 'patient' }).where(eq(users.id, 'pro'));
  await as('pat');
  res = await get(`?date=${date}`);
  assert(res.status === 503 && typeof (await res.json()).error === 'string', 'patient, no professional → 503');
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => finish());
