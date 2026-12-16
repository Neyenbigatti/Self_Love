/**
 * Rate-limit tests for POST /api/auth/register against a TEMP DB.
 * Run with: npx tsx app/api/auth/register/route.test.ts
 */
import { assert, assertLimited, createSchema, expireAllWindows, finish, MESSAGE_60, stubFetch } from '@/lib/security/test-setup';

async function main() {
  const fetchState = stubFetch();
  const { db } = await import('@/lib/db');
  const { users, verificationTokens } = await import('@/lib/db/schema');
  const { POST } = await import('./route');
  await createSchema(db);

  const quietLog = console.log;
  let n = 0;
  const post = (ip: string, body?: unknown) => {
    n++;
    return POST(new Request('http://localhost/api/auth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
      body: JSON.stringify(body ?? { name: 'Nombre', email: `n${n}@t.com`, password: 'password1', phone: '+5491112345678' }),
    }));
  };
  const counts = async () => ({
    users: (await db.select().from(users)).length,
    tokens: (await db.select().from(verificationTokens)).length,
  });

  console.log('\nper-IP limit (5 / 1 h)');
  console.log = () => {}; // silence [Email:DEBUG] noise
  const results: number[] = [];
  for (let i = 0; i < 5; i++) results.push((await post('10.0.0.1')).status);
  console.log = quietLog;
  assert(results.every((s) => s === 201), `5 registrations → 201 as before (got ${results})`);

  const before = await counts();
  const fetchBefore = fetchState.calls;
  console.log = () => {};
  const limited = await post('10.0.0.1');
  console.log = quietLog;
  await assertLimited(limited, MESSAGE_60, 3600, '6th registration from same IP');
  const after = await counts();
  assert(after.users === before.users && after.tokens === before.tokens, 'limited request created no user/token');
  assert(fetchState.calls === fetchBefore, 'limited request attempted no email send');

  console.log = () => {};
  const other = await post('10.0.0.2');
  console.log = quietLog;
  assert(other.status === 201, 'different IP not affected');

  await expireAllWindows(db);
  console.log = () => {};
  const again = await post('10.0.0.1');
  console.log = quietLog;
  assert(again.status === 201, 'after window expiry registration works again');

  console.log('\nunchanged: validation and duplicates still answered as before');
  {
    const res = await post('10.9.9.9', { name: '', email: 'x@t.com', password: 'password1', phone: '+5491112345678' });
    assert(res.status === 400 && (await res.json()).error === 'El nombre es obligatorio', 'empty name → 400');
    const dup = await post('10.9.9.9', { name: 'N', email: 'n1@t.com', password: 'password1', phone: '+5491112345678' });
    assert(dup.status === 409 && (await dup.json()).error === 'El email ya está registrado', 'duplicate → 409');
  }

  finish();
}

main().catch((e) => { console.error(e); process.exit(1); });
