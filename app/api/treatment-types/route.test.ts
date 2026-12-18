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
  const { GET } = await import('./route');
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
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => finish());
