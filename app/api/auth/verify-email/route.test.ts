/**
 * GET /api/auth/verify-email: redirect forwarding to /login against a TEMP DB.
 * Run with: npx tsx app/api/auth/verify-email/route.test.ts
 */
import { randomUUID } from 'node:crypto';
import { assert, createSchema, finish, stubFetch } from '@/lib/security/test-setup';

async function main() {
  stubFetch();
  const { db } = await import('@/lib/db');
  const { users, verificationTokens } = await import('@/lib/db/schema');
  const { generateToken } = await import('@/lib/auth/tokens');
  const { GET } = await import('./route');
  await createSchema(db);

  async function seed(opts: { used?: boolean } = {}) {
    const userId = randomUUID();
    await db.insert(users).values({ id: userId, email: `${userId}@t.com`, passwordHash: 'x', name: 'N', phone: '+5491112345678', role: 'patient' });
    const { raw, hash } = generateToken();
    await db.insert(verificationTokens).values({
      id: randomUUID(), userId, type: 'email_verification', token: hash,
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      usedAt: opts.used ? new Date().toISOString() : null,
    });
    if (opts.used) await db.update(users).set({ emailVerified: true });
    return raw;
  }
  const get = (token: string, redirect?: string) =>
    GET(new Request(`http://localhost/api/auth/verify-email?token=${token}${redirect === undefined ? '' : '&redirect=' + encodeURIComponent(redirect)}`));
  const loc = (res: Response) => new URL(res.headers.get('location') ?? '', 'http://localhost');

  const P = '/patient/book?service=1&date=2025-01-02';
  console.log('\nvalid redirect is forwarded');
  {
    const res = await get(await seed(), P);
    const l = loc(res);
    assert(res.status === 303 && l.pathname === '/login', '303 to /login');
    assert(l.searchParams.get('verified') === '1', 'verified=1');
    assert(l.searchParams.get('redirect') === P, 'redirect forwarded intact');
    assert(res.headers.get('location')!.includes('redirect=' + encodeURIComponent(P)), 'redirect encoded in Location');
    assert(res.headers.get('cache-control') === 'no-store', 'no-store kept');
  }
  {
    const res = await get(await seed({ used: true }), P);
    const l = loc(res);
    assert(l.searchParams.get('verified') === 'already' && l.searchParams.get('redirect') === P, 'verified=already also forwards redirect');
  }

  console.log('\nmalicious redirect is dropped');
  for (const bad of ['https://evil.com', '//evil.com', '/dashboard', '/\\evil', '/\\evil.com', 'javascript:alert(1)']) {
    const res = await get(await seed(), bad);
    const l = loc(res);
    assert(res.status === 303 && l.searchParams.get('verified') === '1' && !l.searchParams.has('redirect') && l.origin === 'http://localhost:3000', `${JSON.stringify(bad)} → verified=1, no redirect`);
  }

  console.log('\nunchanged without redirect / on errors');
  {
    const res = await get(await seed());
    assert(res.headers.get('location') === 'http://localhost:3000/login?verified=1', 'no redirect → exact previous Location');
    const miss = await GET(new Request('http://localhost/api/auth/verify-email'));
    assert(miss.headers.get('location') === 'http://localhost:3000/login?verify_error=missing', 'missing token → previous Location');
    const inv = await get('nope', P);
    assert(!loc(inv).searchParams.has('redirect') && loc(inv).searchParams.get('verify_error') === 'invalid', 'invalid token → verify_error=invalid');
  }

  finish();
}

main().catch((e) => { console.error(e); process.exit(1); });
