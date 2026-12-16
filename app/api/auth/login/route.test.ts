/**
 * Rate-limit tests for POST /api/auth/login against a TEMP DB.
 * Run with: npx tsx app/api/auth/login/route.test.ts
 */
import { assert, assertLimited, createSchema, expireAllWindows, finish, MESSAGE_15, stubFetch } from '@/lib/security/test-setup';

async function main() {
  stubFetch();
  const { db } = await import('@/lib/db');
  const { users } = await import('@/lib/db/schema');
  const { hashPassword } = await import('@/lib/auth');
  const { POST } = await import('./route');
  await createSchema(db);

  const PW = 'correct-password';
  const hash = hashPassword(PW);
  for (const e of ['a@t.com', 'b@t.com']) {
    await db.insert(users).values({ id: e, email: e, passwordHash: hash, name: 'U', role: 'patient', emailVerified: true });
  }
  const post = (email: string, password: string, ip: string) =>
    POST(new Request('http://localhost/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
      body: JSON.stringify({ email, password }),
    }));

  console.log('\nper-email limit (5 / 15 min, counts failures; success resets)');
  for (let i = 1; i <= 5; i++) {
    const res = await post('A@T.com ', 'wrong', `10.0.0.${i}`);
    assert(res.status === 401 && (await res.json()).error === 'Credenciales inválidas', `attempt ${i}: 401 as before`);
  }
  {
    const res = await post('a@t.com', PW, '10.0.0.99');
    assert(!res.headers.get('set-cookie'), '6th (even with correct password) sets no session cookie');
    await assertLimited(res, MESSAGE_15, 900, '6th attempt on same email (normalized, other IP)');
  }
  {
    const res = await post('b@t.com', PW, '10.0.0.1');
    assert(res.status === 200, 'different email not affected');
  }
  await expireAllWindows(db);
  {
    const res = await post('a@t.com', PW, '10.0.0.1');
    assert(res.status === 200, 'after window expiry login works again');
  }
  console.log('\nsuccessful login resets the email counter');
  {
    await expireAllWindows(db);
    for (let i = 0; i < 4; i++) await post('a@t.com', 'wrong', '10.1.0.1');
    const ok = await post('a@t.com', PW, '10.1.0.2');
    assert(ok.status === 200, 'success on 5th attempt');
    let allBeforeLimit = true;
    for (let i = 0; i < 5; i++) {
      const r = await post('a@t.com', 'wrong', '10.1.0.3');
      if (r.status !== 401) allBeforeLimit = false;
    }
    assert(allBeforeLimit, 'counter restarted: 5 more failures still answered 401');
  }

  console.log('\nper-IP limit (20 / 15 min)');
  await db.run('DELETE FROM rate_limits');
  for (let i = 1; i <= 20; i++) {
    const res = await post(`ghost${i}@t.com`, 'x', '172.16.0.1');
    if (res.status !== 401) assert(false, `request ${i} should be 401, got ${res.status}`);
  }
  assert(true, '20 requests from one IP answered as before (401)');
  {
    const res = await post('ghost99@t.com', 'x', '172.16.0.1');
    await assertLimited(res, MESSAGE_15, 900, '21st request from same IP');
    const other = await post('ghost99@t.com', 'x', '172.16.0.2');
    assert(other.status === 401, 'different IP not affected');
  }
  await expireAllWindows(db);
  {
    const res = await post('ghost1@t.com', 'x', '172.16.0.1');
    assert(res.status === 401, 'IP window expiry resets');
  }

  console.log('\nunchanged: validation');
  {
    const res = await post('', 'x', '9.9.9.9');
    assert(res.status === 400 && (await res.json()).error === 'El email es obligatorio', 'empty email → 400');
  }

  finish();
}

main().catch((e) => { console.error(e); process.exit(1); });
