/**
 * Rate-limit tests for POST /api/auth/forgot-password against a TEMP DB.
 * Run with: npx tsx app/api/auth/forgot-password/route.test.ts
 */
import { assert, assertLimited, createSchema, expireAllWindows, finish, MESSAGE_60, stubFetch } from '@/lib/security/test-setup';

async function main() {
  const fetchState = stubFetch();
  const { db } = await import('@/lib/db');
  const { users, verificationTokens } = await import('@/lib/db/schema');
  const { POST } = await import('./route');
  await createSchema(db);

  for (const e of ['real@t.com', 'real2@t.com']) {
    await db.insert(users).values({ id: e, email: e, passwordHash: 'x', name: 'U', role: 'patient', emailVerified: true });
  }
  const post = (email: string, ip: string) =>
    POST(new Request('http://localhost/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
      body: JSON.stringify({ email }),
    }));
  const tokenCount = async () => (await db.select().from(verificationTokens)).length;
  const OK = 'Si el email está registrado, recibirás un enlace';
  const quietLog = console.log;
  const quiet = async <T>(f: () => Promise<T>) => { console.log = () => {}; try { return await f(); } finally { console.log = quietLog; } };

  console.log('\nper-email limit (3 / 1 h), identical for existing and unknown emails');
  for (let i = 0; i < 3; i++) {
    const r1 = await quiet(() => post('Real@t.com', `10.0.0.${i}`));
    const r2 = await quiet(() => post('ghost@t.com', `10.0.1.${i}`));
    assert(r1.status === 200 && (await r1.json()).message === OK, `existing #${i + 1}: 200 as before`);
    assert(r2.status === 200 && (await r2.json()).message === OK, `unknown #${i + 1}: 200 as before`);
  }
  const tokensBefore = await tokenCount();
  const fetchBefore = fetchState.calls;
  const lim1 = await post('real@t.com', '10.0.0.50');
  const lim2 = await post('ghost@t.com', '10.0.1.50');
  const h1 = lim1.headers.get('Retry-After');
  const h2 = lim2.headers.get('Retry-After');
  const b1 = await lim1.clone().json();
  const b2 = await lim2.clone().json();
  assert(lim1.status === lim2.status && JSON.stringify(b1) === JSON.stringify(b2) && h1 === h2,
    'limited response identical for existing vs unknown email (status, body, Retry-After)');
  await assertLimited(lim1, MESSAGE_60, 3600, '4th request for existing email');
  await assertLimited(lim2, MESSAGE_60, 3600, '4th request for unknown email');
  assert(await tokenCount() === tokensBefore, 'limited requests created no token');
  assert(fetchState.calls === fetchBefore, 'limited requests attempted no email send');

  {
    const res = await quiet(() => post('real2@t.com', '10.0.0.50'));
    assert(res.status === 200, 'different email (same IP) not affected');
  }
  await expireAllWindows(db);
  {
    const res = await quiet(() => post('real@t.com', '10.0.0.50'));
    assert(res.status === 200, 'after window expiry works again');
  }

  console.log('\nper-IP limit (10 / 1 h)');
  await db.run('DELETE FROM rate_limits');
  for (let i = 1; i <= 10; i++) {
    const res = await quiet(() => post(`ip${i}@t.com`, '172.16.0.1'));
    if (res.status !== 200) assert(false, `request ${i} should be 200, got ${res.status}`);
  }
  assert(true, '10 requests from one IP answered as before');
  {
    const res = await post('ip99@t.com', '172.16.0.1');
    await assertLimited(res, MESSAGE_60, 3600, '11th request from same IP');
    const other = await quiet(() => post('ip99@t.com', '172.16.0.2'));
    assert(other.status === 200, 'different IP not affected');
  }

  console.log('\nspoofed leftmost x-forwarded-for entries do not create new buckets');
  await db.run('DELETE FROM rate_limits');
  {
    let ok = 0;
    for (let i = 1; i <= 15; i++) {
      const res = await quiet(() => POST(new Request('http://localhost/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': `9.9.9.${i}, 198.51.100.8` },
        body: JSON.stringify({ email: `spoof${i}@t.com` }),
      })));
      if (res.status === 200) ok++;
    }
    assert(ok === 10, `rotating leftmost entry, fixed rightmost: only 10 of 15 pass (got ${ok})`);
    const distinct = await quiet(() => POST(new Request('http://localhost/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '9.9.9.1, 198.51.100.9' },
      body: JSON.stringify({ email: 'spoofx@t.com' }),
    })));
    assert(distinct.status === 200, 'different rightmost entry is an independent bucket');
  }

  console.log('\nunchanged: validation');
  {
    const res = await post('', '9.9.9.9');
    assert(res.status === 400 && (await res.json()).error === 'El email es obligatorio', 'empty email → 400');
  }

  finish();
}

main().catch((e) => { console.error(e); process.exit(1); });
