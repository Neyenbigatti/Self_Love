export {};
/**
 * GET /api/auth/me tests against a TEMP DB (schema from real migrations).
 * Run with: npx tsx app/api/auth/me/route.test.ts
 */
import { assert, finish } from '@/lib/security/test-setup';
import { join } from 'path';
import Module from 'module';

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

async function main() {
  const { db } = await import('@/lib/db');
  const { users } = await import('@/lib/db/schema');
  const { migrate } = await import('drizzle-orm/libsql/migrator');
  const { createToken } = await import('@/lib/auth');
  const { eq } = await import('drizzle-orm');
  const { GET } = await import('./route');
  await migrate(db, { migrationsFolder: join(process.cwd(), 'lib/db/migrations') });

  await db.insert(users).values([
    { id: 'pro', email: 'pro@t.com', passwordHash: 'x', name: 'Dra. Uncal', title: 'Kinesióloga', role: 'professional', emailVerified: true },
    { id: 'pro2', email: 'pro2@t.com', passwordHash: 'x', name: 'Otra', role: 'professional', emailVerified: true },
    { id: 'pat', email: 'pat@t.com', passwordHash: 'x', name: 'Paciente', role: 'patient', emailVerified: true },
  ]);
  const as = async (id: 'pro' | 'pat' | null) => {
    currentCookie = id
      ? await createToken({ sub: id, role: id === 'pro' ? 'professional' : 'patient', sessionVersion: 0 })
      : null;
  };

  console.log('\nanonymous');
  await as(null);
  {
    const res = await GET();
    const json = await res.json();
    assert(res.status === 200 && json.user === null, 'anonymous → 200 with user null (existing behavior)');
    assert(json.professional === null && !('professionals' in json), 'anonymous: professional null, no professionals');
  }

  console.log('\npatient');
  await as('pat');
  {
    const res = await GET();
    const json = await res.json();
    assert(res.status === 200 && json.user?.id === 'pat', 'patient → 200 with user');
    assert(json.professional?.name === 'Dra. Uncal' && json.professional?.title === 'Kinesióloga', 'professional {name,title}');
    assert(Object.keys(json.professional).sort().join() === 'name,title', 'professional exposes only name and title');
    assert(!('professionals' in json), 'no professionals list');
    assert(json.emailVerified === true, 'emailVerified preserved');
  }

  console.log('\nprofessional session');
  await as('pro');
  {
    const res = await GET();
    const json = await res.json();
    assert(res.status === 200 && json.user?.id === 'pro' && json.professional === null && !('professionals' in json),
      'professional → user returned, professional null, no professionals');
  }

  console.log('\nno professional configured');
  await db.update(users).set({ role: 'patient' }).where(eq(users.role, 'professional'));
  await as('pat');
  {
    const res = await GET();
    const json = await res.json();
    assert(res.status === 200 && json.professional === null, 'patient with no clinic professional → professional null');
  }
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => finish());
