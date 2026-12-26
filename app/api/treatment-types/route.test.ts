export {};
/**
 * GET /api/treatment-types: patients always get the clinic professional's treatments.
 * Temp DB with real migrations. Run with: npx tsx app/api/treatment-types/route.test.ts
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
  const { users, treatmentTypes } = await import('@/lib/db/schema');
  const { migrate } = await import('drizzle-orm/libsql/migrator');
  const { createToken } = await import('@/lib/auth');
  const { GET, POST } = await import('./route');
  await migrate(db, { migrationsFolder: join(process.cwd(), 'lib/db/migrations') });

  const mk = (id: string, role: 'patient' | 'professional') =>
    ({ id, email: `${id}@t.com`, passwordHash: 'x', name: id, role, emailVerified: true });
  await db.insert(users).values([mk('pro', 'professional'), mk('pat', 'patient'), mk('pat2', 'patient')]);
  const tt = (id: string, owner: string, name: string, isActive = true) =>
    ({ id, professionalId: owner, name, duration: 30, isActive });
  await db.insert(treatmentTypes).values([
    tt('t1', 'pro', 'Activo'), tt('t2', 'pro', 'Inactivo', false), tt('t3', 'pat2', 'Ajeno'),
  ]);

  const as = async (id: 'pro' | 'pat') => {
    currentCookie = await createToken({ sub: id, role: id === 'pro' ? 'professional' : 'patient', sessionVersion: 0 });
  };
  const get = (qs = '') => GET(new Request(`http://localhost/api/treatment-types${qs}`));
  const names = async (res: Response) => ((await res.json()).treatmentTypes as { name: string }[]).map((t) => t.name);

  console.log('\npatient');
  await as('pat');
  let res = await get();
  assert(res.status === 200 && JSON.stringify(await names(res)) === JSON.stringify(['Activo']), 'no professionalId → 200, active treatments of clinic professional');
  res = await get('?professionalId=pat2');
  assert(res.status === 200 && JSON.stringify(await names(res)) === JSON.stringify(['Activo']), 'other professionalId ignored');

  console.log('\nprofessional unchanged');
  await as('pro');
  res = await get();
  assert(res.status === 200 && (await names(res)).length === 2, 'own treatments incl. inactive');
  res = await get('?professionalId=pat2');
  assert(res.status === 200 && JSON.stringify(await names(res)) === JSON.stringify(['Ajeno']), 'professional with explicit professionalId unchanged');

  console.log('\nno professional configured');
  const { eq } = await import('drizzle-orm');
  await db.update(users).set({ role: 'patient' }).where(eq(users.id, 'pro'));
  await as('pat');
  res = await get();
  assert(res.status === 503 && typeof (await res.json()).error === 'string', 'patient, no professional → 503');

  // ── POST race: conflicting row appears after the pre-check passes ────────
  await db.update(users).set({ role: 'professional' }).where(eq(users.id, 'pro'));
  await as('pro');
  const origError = console.error;
  console.error = () => {};
  const post = (body: unknown) =>
    POST(new Request('http://localhost/api/treatment-types', { method: 'POST', body: JSON.stringify(body) }));
  const countFor = async (name: string) =>
    (await db.select().from(treatmentTypes).where(eq(treatmentTypes.name, name))).length;
  const origInsert = db.insert.bind(db);
  const raceInsert = (mutate: () => Promise<unknown>) => {
    const wrap = (o: any): any =>
      new Proxy(o, {
        get(t, p) {
          if (p === 'then') return (a: any, b: any) => mutate().then(() => t.then(a, b));
          const v = t[p];
          return typeof v === 'function' ? (...x: unknown[]) => wrap(v.apply(t, x)) : v;
        },
      });
    (db as any).insert = (...args: unknown[]) => {
      (db as any).insert = origInsert;
      return wrap((origInsert as any)(...args));
    };
  };

  console.log('\nPOST normal create → 201');
  res = await post({ name: 'Fresh', duration: 30 });
  assert(res.status === 201 && (await res.json()).treatmentType.name === 'Fresh', 'created');

  console.log('\nPOST pre-check duplicate → 409');
  res = await post({ name: 'fresh', duration: 30 });
  assert(res.status === 409 && (await res.json()).error === 'Ya existe un tratamiento con este nombre', 'pre-check 409');

  console.log('\nrace: POST loses to concurrent insert → 409');
  raceInsert(async () => {
    await db.insert(treatmentTypes).values({ id: 'racer', professionalId: 'pro', name: 'Raced', duration: 15 } as never);
  });
  res = await post({ name: 'Raced', duration: 30 });
  assert(res.status === 409, `→ 409 (got ${res.status})`);
  assert((await res.json()).error === 'Ya existe un tratamiento con este nombre', 'duplicate message');
  assert((await countFor('Raced')) === 1, 'only the racer row stored');
  const racer = (await db.select().from(treatmentTypes).where(eq(treatmentTypes.id, 'racer')))[0];
  assert(racer.duration === 15, 'racer row untouched');

  console.log('\nPOST non-unique DB error still → 500');
  {
    const { sql } = await import('drizzle-orm');
    await db.run(sql`CREATE TRIGGER fail_tt_insert BEFORE INSERT ON treatment_types BEGIN SELECT RAISE(ABORT, 'boom'); END`);
    let status = 0;
    try { status = (await post({ name: 'Boom', duration: 30 })).status; }
    finally { await db.run(sql`DROP TRIGGER fail_tt_insert`); }
    assert(status === 500, `→ 500 (got ${status})`);
    assert((await countFor('Boom')) === 0, 'nothing stored');
  }
  console.error = origError;
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => finish());
