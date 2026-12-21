export {};
/**
 * Dashboard stats API tests against a TEMP DB (schema from real migrations).
 * Run with: npx tsx app/api/dashboard/stats/route.test.ts
 */
import { assert, finish } from '@/lib/security/test-setup';
import { join } from 'path';
import Module from 'module';
import { startOfWeek, endOfWeek, startOfMonth, subDays, subWeeks, format } from 'date-fns';

// getSession() reads next/headers cookies(), only available inside a request: stub it.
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

const fmt = (d: Date) => format(d, 'yyyy-MM-dd');
const calcTrend = (c: number, p: number) => (p === 0 ? (c > 0 ? 100 : 0) : Math.round(((c - p) / p) * 100));

async function main() {
  const { db } = await import('@/lib/db');
  const { users, appointments } = await import('@/lib/db/schema');
  const { migrate } = await import('drizzle-orm/libsql/migrator');
  const { createToken } = await import('@/lib/auth');
  const { GET } = await import('./route');
  await migrate(db, { migrationsFolder: join(process.cwd(), 'lib/db/migrations') });

  const now = new Date();
  const today = fmt(now);
  const weekStart = fmt(startOfWeek(now, { weekStartsOn: 1 }));
  const weekEnd = fmt(endOfWeek(now, { weekStartsOn: 1 }));
  const monthStart = fmt(startOfMonth(now));
  const sameDayLastWeek = fmt(subDays(now, 7));
  const lastWeekStart = fmt(startOfWeek(subWeeks(now, 1), { weekStartsOn: 1 }));
  const lastWeekEnd = fmt(endOfWeek(subWeeks(now, 1), { weekStartsOn: 1 }));
  const farPast = '2000-01-15';

  for (const [id, role] of [['pro', 'professional'], ['pro2', 'professional'], ['pat', 'patient']] as const) {
    await db.insert(users).values({
      id, email: `${id}@t.com`, passwordHash: 'x', name: id, role, emailVerified: true,
      ...(role === 'patient' ? { createdAt: `${farPast} 09:00:00` } : {}),
    });
  }
  // Patients: createdAt strings straddling the month boundary
  const patientCreated = [
    `${farPast} 10:00:00`, `${farPast} 11:00:00`, // before month
    `${monthStart}`,                              // exactly monthStart (date only)
    `${monthStart} 00:00:00`,                     // monthStart with time
    `${monthStart} 12:00:00`,                     // after
    `${today} 23:59:59`,                          // after (this month, unless today==monthStart: still >=)
  ];
  const seededPatients: { createdAt: string }[] = [{ createdAt: `${farPast} 09:00:00` }]; // 'pat'
  for (let i = 0; i < patientCreated.length; i++) {
    await db.insert(users).values({
      id: `p${i}`, email: `p${i}@t.com`, passwordHash: 'x', name: `p${i}`, role: 'patient', createdAt: patientCreated[i],
    });
    seededPatients.push({ createdAt: patientCreated[i] });
  }
  // professionals' createdAt must not count as patients (role filter)

  type Row = { pro: string; date: string; status: 'pending' | 'confirmed' | 'completed' | 'cancelled' };
  const rows: Row[] = [];
  const add = (pro: string, date: string, status: Row['status'], n = 1) => { for (let i = 0; i < n; i++) rows.push({ pro, date, status }); };
  add('pro', today, 'pending', 2);
  add('pro', today, 'confirmed', 3);
  add('pro', today, 'completed', 2);
  add('pro', today, 'cancelled', 4);
  add('pro', weekStart, 'confirmed', 1);
  add('pro', weekEnd, 'confirmed', 2);
  add('pro', sameDayLastWeek, 'confirmed', 1);
  add('pro', sameDayLastWeek, 'completed', 1);
  add('pro', sameDayLastWeek, 'cancelled', 5);
  add('pro', lastWeekStart, 'confirmed', 3);
  add('pro', lastWeekEnd, 'confirmed', 1);
  add('pro', '2000-01-10', 'pending', 2);
  add('pro', '2999-01-10', 'pending', 1);
  add('pro', '2000-01-10', 'confirmed', 4); // outside both weeks
  // other professional must be excluded
  add('pro2', today, 'confirmed', 7);
  add('pro2', today, 'completed', 3);
  add('pro2', weekEnd, 'confirmed', 2);
  add('pro2', sameDayLastWeek, 'confirmed', 2);
  add('pro2', lastWeekStart, 'confirmed', 2);
  add('pro2', '2000-01-10', 'pending', 5);
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    await db.insert(appointments).values({
      id: `a${i}`, patientId: 'pat', professionalId: r.pro, treatmentType: 'Masaje',
      date: r.date, startTime: '09:00', endTime: '09:30', status: r.status,
    });
  }

  // Independent oracle over the seeded data
  const mine = rows.filter((r) => r.pro === 'pro');
  const n = (f: (r: Row) => boolean) => mine.filter(f).length;
  const todayCount = n((r) => r.date === today && r.status !== 'cancelled');
  const todayCompleted = n((r) => r.date === today && r.status === 'completed');
  const weekConfirmed = n((r) => r.date >= weekStart && r.date <= weekEnd && r.status === 'confirmed');
  const pendingCount = n((r) => r.status === 'pending');
  const lwToday = n((r) => r.date === sameDayLastWeek && r.status !== 'cancelled');
  const lwConfirmed = n((r) => r.date >= lastWeekStart && r.date <= lastWeekEnd && r.status === 'confirmed');
  const totalPats = seededPatients.length;
  const newThisMonth = seededPatients.filter((p) => p.createdAt >= monthStart).length;
  const beforeMonth = seededPatients.filter((p) => p.createdAt <= monthStart).length;
  const expected = {
    stats: {
      appointmentsToday: todayCount,
      appointmentsTodayCompleted: todayCompleted,
      confirmedThisWeek: weekConfirmed,
      pendingCount,
      totalPatients: totalPats,
      newPatientsThisMonth: newThisMonth,
      trends: {
        appointmentsToday: calcTrend(todayCount, lwToday),
        confirmedThisWeek: calcTrend(weekConfirmed, lwConfirmed),
        totalPatients: calcTrend(totalPats, beforeMonth),
      },
    },
  };

  const as = async (id: 'pro' | 'pro2' | 'pat' | null) => {
    currentCookie = id
      ? await createToken({ sub: id, role: id === 'pat' ? 'patient' : 'professional', sessionVersion: 0 })
      : null;
  };

  // Count DB round-trips issued through db.select (informational)
  let selects = 0;
  const origSelect = db.select.bind(db);
  (db as { select: unknown }).select = ((...a: unknown[]) => { selects++; return (origSelect as (...x: unknown[]) => unknown)(...a); });

  console.log('\nauth');
  await as(null);
  {
    const res = await GET();
    assert(res.status === 401, `anonymous → 401 (got ${res.status})`);
  }
  await as('pat');
  {
    const res = await GET();
    assert(res.status === 403, `patient → 403 (got ${res.status})`);
  }

  console.log('\nprofessional stats');
  await as('pro');
  selects = 0;
  {
    const res = await GET();
    const json = await res.json();
    console.log('  response:', JSON.stringify(json));
    console.log(`  db.select calls: ${selects}`);
    assert(res.status === 200, 'status 200');
    assert(JSON.stringify(json) === JSON.stringify(expected), 'exact body (values, key order)');
    assert(Object.values(json.stats).every((v) => typeof v === 'number' || typeof v === 'object'), 'counts are numbers');
    assert(todayCount > 0 && pendingCount > 0 && weekConfirmed > 0, 'seed sanity: non-zero counts');
  }

  console.log('\nother professional scoping');
  await as('pro2');
  {
    const json = await (await GET()).json();
    const m = rows.filter((r) => r.pro === 'pro2');
    const c = (f: (r: Row) => boolean) => m.filter(f).length;
    assert(json.stats.appointmentsToday === c((r) => r.date === today && r.status !== 'cancelled'), 'pro2 appointmentsToday');
    assert(json.stats.pendingCount === 5, 'pro2 pending only own');
    assert(json.stats.totalPatients === totalPats, 'patients are global');
  }

  console.log('\nempty professional → zeros as numbers');
  await db.insert(users).values({ id: 'pro3', email: 'pro3@t.com', passwordHash: 'x', name: 'p3', role: 'professional', emailVerified: true });
  currentCookie = await createToken({ sub: 'pro3', role: 'professional', sessionVersion: 0 });
  {
    const json = await (await GET()).json();
    const s = json.stats;
    assert(s.appointmentsToday === 0 && s.appointmentsTodayCompleted === 0 && s.confirmedThisWeek === 0 && s.pendingCount === 0, 'zero appointment counts (numbers, not null)');
    assert(s.trends.appointmentsToday === 0 && s.trends.confirmedThisWeek === 0, 'zero trends');
    assert(s.totalPatients === totalPats, 'patient total unaffected');
  }

  finish();
}

main().catch((e) => { console.error(e); process.exit(1); });

