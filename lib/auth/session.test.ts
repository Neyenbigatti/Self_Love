/**
 * Session-version tests (sessions must die after a password reset) against a TEMP DB.
 * Schema comes from the real migrations. Run with: npx tsx lib/auth/session.test.ts
 */
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { pathToFileURL } from 'url';
import { SignJWT } from 'jose';

const dir = mkdtempSync(join(tmpdir(), 'selflove-session-'));
process.env.TURSO_DB_URL = pathToFileURL(join(dir, 'test.db')).href;
delete process.env.TURSO_AUTH_TOKEN;
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123';
process.env.RESEND_API_KEY ??= 're_test_dummy';

let passed = 0;
let failed = 0;
function assert(c: boolean, label: string) {
  if (c) { console.log(`  ✅ ${label}`); passed++; }
  else { console.log(`  ❌ ${label}`); failed++; }
}

async function main() {
  const { db } = await import('@/lib/db');
  const { users, verificationTokens } = await import('@/lib/db/schema');
  const { eq } = await import('drizzle-orm');
  const { migrate } = await import('drizzle-orm/libsql/migrator');
  const { hashPassword } = await import('@/lib/auth');
  const { generateToken } = await import('@/lib/auth/tokens');
  const session = await import('@/lib/auth/session');
  const { POST: login } = await import('@/app/api/auth/login/route');
  const { POST: reset } = await import('@/app/api/auth/reset-password/route');

  await migrate(db, { migrationsFolder: join(process.cwd(), 'lib/db/migrations') });

  const PW = 'old-password-1';
  await db.insert(users).values({
    id: 'u1', email: 'u1@t.com', passwordHash: hashPassword(PW), name: 'U', role: 'patient', emailVerified: true,
  });

  const doLogin = async (password: string) => {
    const res = await login(new Request('http://localhost/api/auth/login', {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '1.1.1.1' },
      body: JSON.stringify({ email: 'u1@t.com', password }),
    }));
    const m = /session=([^;]+)/.exec(res.headers.get('set-cookie') ?? '');
    return { status: res.status, cookie: m?.[1] ?? null };
  };
  let n = 0;
  const doReset = async (opts: { expired?: boolean; used?: boolean } = {}, pw = 'new-password-1') => {
    n++;
    const { raw, hash } = generateToken();
    await db.insert(verificationTokens).values({
      id: `t${n}`, userId: 'u1', type: 'password_reset', token: hash,
      expiresAt: new Date(Date.now() + (opts.expired ? -3600_000 : 3600_000)).toISOString(),
      usedAt: opts.used ? new Date().toISOString() : null,
    });
    const res = await reset(new Request('http://localhost/api/auth/reset-password', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: raw, password: pw }),
    }));
    return res.status;
  };
  const version = async () => (await db.select({ v: users.sessionVersion }).from(users).where(eq(users.id, 'u1')))[0].v;
  const legacyToken = () => new SignJWT({ sub: 'u1', role: 'patient' })
    .setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('7d')
    .sign(new TextEncoder().encode(process.env.JWT_SECRET));

  console.log('\nlogin → session valid');
  const first = await doLogin(PW);
  assert(first.status === 200 && !!first.cookie, 'login 200 + cookie');
  assert((await version()) === 0, 'new users start at sessionVersion 0');
  const claims = await session.verifyToken(first.cookie!);
  assert(claims?.sv === 0, 'token carries sv = current version (0)');
  assert((await session.getSessionFromToken(first.cookie!))?.id === 'u1', 'session valid before reset');
  assert((await session.getSessionFromToken('garbage')) === null, 'garbage token → null');

  console.log('\nlegacy token without sv');
  const legacy = await legacyToken();
  assert((await session.getSessionFromToken(legacy))?.id === 'u1', 'missing sv accepted while version is 0');

  console.log('\nfailed resets do not bump version');
  assert((await doReset({ expired: true })) === 410, 'expired token → 410');
  assert((await doReset({ used: true })) === 410, 'used token → 410');
  assert((await version()) === 0, 'version still 0');
  assert((await session.getSessionFromToken(first.cookie!))?.id === 'u1', 'old cookie still valid');
  {
    // forced password-update failure: the whole transaction (incl. token consumption) rolls back
    await db.run('CREATE TRIGGER fail_pw BEFORE UPDATE OF password_hash ON users BEGIN SELECT RAISE(ABORT, \'boom\'); END');
    const origError = console.error; console.error = () => {};
    const status = await doReset();
    console.error = origError;
    await db.run('DROP TRIGGER fail_pw');
    assert(status === 500, 'forced update failure → 500');
    assert((await version()) === 0, 'version not bumped on failure');
    assert((await session.getSessionFromToken(first.cookie!))?.id === 'u1', 'old cookie still valid after failed reset');
  }

  console.log('\nsuccessful reset');
  assert((await doReset()) === 200, 'reset 200');
  assert((await version()) === 1, 'version bumped to 1');
  assert((await session.getSessionFromToken(first.cookie!)) === null, 'old cookie rejected');
  assert((await session.getSessionFromToken(legacy)) === null, 'legacy (no sv) token rejected after reset');
  assert((await doLogin(PW)).status === 401, 'old password cannot log in');
  const second = await doLogin('new-password-1');
  assert(second.status === 200 && !!second.cookie, 'new login works');
  assert((await session.verifyToken(second.cookie!))?.sv === 1, 'new token carries sv = 1');
  assert((await session.getSessionFromToken(second.cookie!))?.id === 'u1', 'new cookie valid');

  console.log('\nsv claim strictness');
  const MISSING = Symbol('missing');
  const signWith = (sv: unknown) => {
    const claims: Record<string, unknown> = { sub: 'u1', role: 'patient' };
    if (sv !== MISSING) claims.sv = sv;
    return new SignJWT(claims as never)
      .setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('7d')
      .sign(new TextEncoder().encode(process.env.JWT_SECRET));
  };
  const cases: [string, unknown][] = [
    ['missing', MISSING], ['0', 0], ['1', 1], ['"1"', '1'], ['"0"', '0'], ['2', 2],
    ['-1', -1], ['1.5', 1.5], ['null', null], ['[]', []], ['true', true],
  ];
  for (const stored of [0, 1]) {
    await db.update(users).set({ sessionVersion: stored }).where(eq(users.id, 'u1'));
    for (const [name, sv] of cases) {
      const expected = sv === MISSING ? stored === 0 : typeof sv === 'number' && sv === stored;
      const ok = (await session.getSessionFromToken(await signWith(sv))) !== null;
      assert(ok === expected, `stored ${stored}, sv ${name} → ${expected ? 'accepted' : 'rejected'}`);
    }
  }

}
main()
  .catch((e) => { console.error(e); failed++; })
  .finally(() => {
    try { rmSync(dir, { recursive: true, force: true }); }
    catch { console.warn(`  (temp dir kept, file locked on Windows: ${dir})`); }
    console.log(`\n  ${passed}/${passed + failed} passed, ${failed} failed`);
    process.exit(failed > 0 ? 1 : 0);
  });
