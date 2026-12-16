/**
 * Rate-limit tests for POST /api/auth/resend-verification against a TEMP DB.
 * Run with: npx tsx app/api/auth/resend-verification/route.test.ts
 */
import { assert, assertLimited, createSchema, expireAllWindows, finish, MESSAGE_60, stubFetch } from '@/lib/security/test-setup';

async function main() {
  const fetchState = stubFetch();
  const { db } = await import('@/lib/db');
  const { users, verificationTokens } = await import('@/lib/db/schema');
  const { POST } = await import('./route');
  await createSchema(db);

  const oldTs = '2020-01-01 00:00:00';
  for (const e of ['pending@t.com', 'pending2@t.com']) {
    await db.insert(users).values({ id: e, email: e, passwordHash: 'x', name: 'U', role: 'patient', emailVerified: false });
    await db.insert(verificationTokens).values({
      id: 't-' + e, userId: e, type: 'email_verification', token: 'h-' + e,
      expiresAt: new Date(Date.now() + 3600_000).toISOString(), createdAt: oldTs,
    });
  }
  const post = (email: string, ip: string) =>
    POST(new Request('http://localhost/api/auth/resend-verification', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
      body: JSON.stringify({ email }),
    }));
  const tokenCount = async () => (await db.select().from(verificationTokens)).length;
  const quietLog = console.log;
  const quiet = async <T>(f: () => Promise<T>) => { console.log = () => {}; try { return await f(); } finally { console.log = quietLog; } };

  console.log('\nexisting cooldown unchanged');
  {
    const r1 = await quiet(() => post('pending@t.com', '10.0.0.1'));
    assert(r1.status === 200 && (await r1.json()).message === 'Email reenviado', 'first resend → 200');
    const r2 = await quiet(() => post('pending@t.com', '10.0.0.1'));
    const j2 = await r2.json();
    assert(r2.status === 429 && /^Esperá \d+ segundos antes de reenviar$/.test(j2.error), `cooldown 429 message preserved (got "${j2.error}")`);
  }

  console.log('\nper-IP limit (10 / 1 h)');
  await db.run('DELETE FROM rate_limits');
  for (let i = 1; i <= 10; i++) {
    const res = await quiet(() => post(`ghost${i}@t.com`, '172.16.0.1'));
    if (res.status !== 200) assert(false, `request ${i} should be 200, got ${res.status}`);
  }
  assert(true, '10 requests from one IP answered as before');
  {
    const tokensBefore = await tokenCount();
    const fetchBefore = fetchState.calls;
    const res = await post('pending2@t.com', '172.16.0.1');
    await assertLimited(res, MESSAGE_60, 3600, '11th request from same IP');
    assert(await tokenCount() === tokensBefore, 'limited request created no token');
    assert(fetchState.calls === fetchBefore, 'limited request attempted no email send');
    const other = await quiet(() => post('pending2@t.com', '172.16.0.2'));
    assert(other.status === 200, 'different IP not affected');
  }
  await expireAllWindows(db);
  {
    const res = await quiet(() => post('ghost1@t.com', '172.16.0.1'));
    assert(res.status === 200, 'after window expiry works again');
  }

  console.log('\nunchanged: validation');
  {
    const res = await post('', '9.9.9.9');
    assert(res.status === 400 && (await res.json()).error === 'El email es obligatorio', 'empty email → 400');
  }

  finish();
}

main().catch((e) => { console.error(e); process.exit(1); });
