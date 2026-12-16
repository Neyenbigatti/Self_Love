/**
 * Unit tests for lib/security/rate-limit.ts against a TEMP DB.
 * Run with: npx tsx lib/security/rate-limit.test.ts
 */
import { assert, createSchema, finish } from './test-setup';

async function main() {
  const { db } = await import('@/lib/db');
  const { rateLimits } = await import('@/lib/db/schema');
  const rl = await import('./rate-limit');
  await createSchema(db);

  const T0 = 1_000_000_000_000;
  const MIN = 60_000;

  console.log('\ncheckRateLimit: fixed window');
  {
    const r1 = await rl.checkRateLimit('k1', 3, 10 * MIN, T0);
    const r2 = await rl.checkRateLimit('k1', 3, 10 * MIN, T0 + 1000);
    const r3 = await rl.checkRateLimit('k1', 3, 10 * MIN, T0 + 2000);
    const r4 = await rl.checkRateLimit('k1', 3, 10 * MIN, T0 + 3000);
    assert(r1.allowed && r2.allowed && r3.allowed, 'first 3 allowed');
    assert(!r4.allowed, '4th blocked');
    assert(r4.retryAfterSeconds === 597, `retryAfterSeconds = time left in window (got ${r4.retryAfterSeconds})`);
    const r5 = await rl.checkRateLimit('k1', 3, 10 * MIN, T0 + 4000);
    assert(!r5.allowed && r5.retryAfterSeconds === 596, 'still blocked, retry shrinks');
    const other = await rl.checkRateLimit('k2', 3, 10 * MIN, T0 + 4000);
    assert(other.allowed, 'different key unaffected');
    const after = await rl.checkRateLimit('k1', 3, 10 * MIN, T0 + 10 * MIN);
    assert(after.allowed, 'window expiry resets the counter');
    const after2 = await rl.checkRateLimit('k1', 3, 10 * MIN, T0 + 10 * MIN + 1);
    assert(after2.allowed, 'new window counts from 1 again');
  }

  console.log('\nconcurrency');
  {
    const results = await Promise.all(
      Array.from({ length: 12 }, () => rl.checkRateLimit('conc', 5, 10 * MIN, T0)),
    );
    const allowed = results.filter((r) => r.allowed).length;
    assert(allowed === 5, `exactly 5 of 12 concurrent allowed (got ${allowed})`);
    const rows = await db.select().from(rateLimits);
    const row = rows.find((r) => r.key === 'conc');
    assert(row?.count === 12, `stored count is exactly 12 (got ${row?.count})`);
  }

  console.log('\nresetRateLimit');
  {
    await rl.checkRateLimit('rst', 1, 10 * MIN, T0);
    await rl.resetRateLimit('rst');
    const r = await rl.checkRateLimit('rst', 1, 10 * MIN, T0);
    assert(r.allowed, 'allowed again after reset');
  }

  console.log('\npurge of expired rows');
  {
    await db.run('DELETE FROM rate_limits');
    for (let i = 0; i < 150; i++) {
      await db.insert(rateLimits).values({ key: `old${i}`, count: 1, windowStart: 0, expiresAt: 100 });
    }
    await db.insert(rateLimits).values({ key: 'live', count: 1, windowStart: T0, expiresAt: T0 + MIN });
    await rl.purgeExpiredRateLimits(T0);
    let rows = await db.select().from(rateLimits);
    assert(rows.length === 51, `purge is bounded to one batch of 100 (left ${rows.length})`);
    await rl.purgeExpiredRateLimits(T0);
    rows = await db.select().from(rateLimits);
    assert(rows.length === 1 && rows[0].key === 'live', 'second pass removes the rest, keeps live row');
  }

  console.log('\nfail open');
  {
    await db.run('ALTER TABLE rate_limits RENAME TO rate_limits_off');
    const errors: unknown[][] = [];
    const orig = console.error;
    console.error = (...a: unknown[]) => { errors.push(a); };
    const r = await rl.checkRateLimit('login:ip:203.0.113.9', 1, MIN, T0);
    const r2 = await rl.checkRateLimit('login:ip:203.0.113.9', 1, MIN, T0);
    console.error = orig;
    await db.run('ALTER TABLE rate_limits_off RENAME TO rate_limits');
    assert(r.allowed && r2.allowed, 'DB failure → request allowed');
    assert(errors.length === 2, 'console.error called');
    assert(!JSON.stringify(errors.map((e) => e.map(String))).includes('203.0.113.9'), 'log has no key/IP');
  }

  console.log('\ngetClientIp');
  {
    const mk = (h: Record<string, string>) => new Request('http://x/', { headers: h });
    assert(rl.getClientIp(mk({ 'x-forwarded-for': ' 1.1.1.1 , 2.2.2.2 ' })) === '2.2.2.2', 'rightmost x-forwarded-for entry, trimmed');
    assert(rl.getClientIp(mk({ 'x-forwarded-for': '9.9.9.9, 198.51.100.8' })) === '198.51.100.8', 'client-prepended entry ignored');
    assert(rl.getClientIp(mk({ 'x-forwarded-for': ' 5.5.5.5 ' })) === '5.5.5.5', 'single entry unchanged');
    assert(rl.getClientIp(mk({ 'x-forwarded-for': '1.1.1.1, 2.2.2.2, ' })) === '2.2.2.2', 'trailing empty entry skipped');
    assert(rl.getClientIp(mk({ 'x-forwarded-for': ' , ', 'x-real-ip': '6.6.6.6' })) === '6.6.6.6', 'only-empty entries → x-real-ip');
    assert(rl.getClientIp(mk({ 'x-real-ip': ' 3.3.3.3 ' })) === '3.3.3.3', 'x-real-ip fallback');
    assert(rl.getClientIp(mk({ 'x-forwarded-for': '', 'x-real-ip': '4.4.4.4' })) === '4.4.4.4', 'empty xff → x-real-ip');
    assert(rl.getClientIp(mk({})) === 'unknown', "fallback 'unknown'");
  }

  console.log('\nrateLimitedResponse');
  {
    const res = rl.rateLimitedResponse(61);
    const json = await res.json();
    assert(res.status === 429 && res.headers.get('Retry-After') === '61', '429 + Retry-After');
    assert(json.error === 'Demasiados intentos. Probá de nuevo en 2 minutos.', 'ceil(61/60)=2 minutes');
    const res2 = rl.rateLimitedResponse(1);
    assert((await res2.json()).error === 'Demasiados intentos. Probá de nuevo en 1 minuto.', 'N=1 singular');
    const res3 = rl.rateLimitedResponse(0);
    assert((await res3.json()).error === 'Demasiados intentos. Probá de nuevo en 1 minuto.' && res3.headers.get('Retry-After') === '1', 'zero → 1');
  }

  finish();
}

main().catch((e) => { console.error(e); process.exit(1); });
