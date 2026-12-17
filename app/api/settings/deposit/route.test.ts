export {};
/**
 * Deposit settings API tests against a TEMP DB (schema from real migrations).
 * Run with: npx tsx app/api/settings/deposit/route.test.ts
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
  const { users, settings } = await import('@/lib/db/schema');
  const { migrate } = await import('drizzle-orm/libsql/migrator');
  const { createToken } = await import('@/lib/auth');
  const { GET, PUT } = await import('./route');
  await migrate(db, { migrationsFolder: join(process.cwd(), 'lib/db/migrations') });

  for (const [id, role] of [['pro', 'professional'], ['pat', 'patient']] as const) {
    await db.insert(users).values({ id, email: `${id}@t.com`, passwordHash: 'x', name: id, role, emailVerified: true });
  }
  const as = async (id: 'pro' | 'pat' | null) => {
    currentCookie = id
      ? await createToken({ sub: id, role: id === 'pro' ? 'professional' : 'patient', sessionVersion: 0 })
      : null;
  };
  const put = (body: unknown, raw = false) =>
    PUT(new Request('http://localhost/api/settings/deposit', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: raw ? (body as string) : JSON.stringify(body),
    }));
  const read = async () => (await (await GET()).json()).amount;

  console.log('\nauth');
  await as(null);
  assert((await GET()).status === 401, 'GET anonymous → 401');
  assert((await put({ amount: 20000 })).status === 401, 'PUT anonymous → 401');

  console.log('\ndefault read');
  await as('pat');
  {
    const res = await GET();
    assert(res.status === 200, 'patient GET → 200');
    assert((await res.json()).amount === 17000, 'default amount 17000');
  }
  await as('pro');
  assert((await read()) === 17000, 'professional GET → 17000');

  console.log('\npatient cannot update');
  await as('pat');
  {
    const res = await put({ amount: 99999 });
    assert(res.status === 403, 'patient PUT → 403');
    assert((await db.select().from(settings)).length === 0, 'nothing stored');
    assert((await read()) === 17000, 'value unchanged');
  }

  console.log('\nprofessional update');
  await as('pro');
  {
    const res = await put({ amount: 20000 });
    assert(res.status === 200 && (await res.json()).amount === 20000, 'PUT 20000 → 200 with amount');
    assert((await read()) === 20000, 'GET reflects 20000');
    await as('pat');
    assert((await read()) === 20000, 'patient sees 20000');
    await as('pro');
    assert((await put({ amount: 15000 })).status === 200 && (await read()) === 15000, 'second update (upsert) → 15000');
    assert((await db.select().from(settings)).length === 1, 'single row');
  }

  console.log('\ninvalid amounts leave value unchanged');
  const origError = console.error; console.error = () => {};
  const bad: [string, unknown, string][] = [
    ['zero', { amount: 0 }, 'El monto debe ser mayor a 0'],
    ['negative', { amount: -5 }, 'El monto debe ser mayor a 0'],
    ['fraction', { amount: 100.5 }, 'El monto debe ser un número entero'],
    ['string', { amount: '17000' }, 'El monto debe ser un número entero'],
    ['null', { amount: null }, 'El monto debe ser un número entero'],
    ['missing', {}, 'El monto debe ser un número entero'],
  ];
  for (const [label, body, msg] of bad) {
    const res = await put(body);
    const json = await res.json();
    assert(res.status === 400, `${label} → 400 (got ${res.status})`);
    assert(json.error === msg, `${label} message "${msg}" (got "${json.error}")`);
    assert((await read()) === 15000, `${label}: value still 15000`);
  }
  {
    const res = await put('not json', true);
    assert(res.status === 400, 'malformed JSON → 400');
    assert((await res.json()).error === 'JSON inválido', 'malformed JSON message');
    assert((await read()) === 15000, 'malformed JSON: value unchanged');
  }
  console.error = origError;
  finish();
}
main().catch((e) => { console.error(e); process.exit(1); });
