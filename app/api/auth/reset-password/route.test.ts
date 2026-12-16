/**
 * Tests for POST /api/auth/reset-password against a TEMP DB.
 * Run with: npx tsx app/api/auth/reset-password/route.test.ts
 */
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { pathToFileURL } from 'url';

const dir = mkdtempSync(join(tmpdir(), 'selflove-reset-'));
process.env.TURSO_DB_URL = pathToFileURL(join(dir, 'test.db')).href;
delete process.env.TURSO_AUTH_TOKEN;
process.env.JWT_SECRET ??= 'test-secret-test-secret-test-secret-123';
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
  const { hashPassword, verifyPassword } = await import('@/lib/auth');
  const { generateToken } = await import('@/lib/auth/tokens');
  const { POST } = await import('./route');

  await db.run(`CREATE TABLE users (
    id text PRIMARY KEY NOT NULL, email text NOT NULL UNIQUE, password_hash text NOT NULL,
    name text NOT NULL, phone text, role text NOT NULL, avatar text, date_of_birth text,
    gender text, address text, notes text, title text, clinic_name text,
    email_verified integer NOT NULL DEFAULT 0, email_verified_at text,
    session_version integer NOT NULL DEFAULT 0,
    created_at text NOT NULL DEFAULT (datetime('now')))`);
  await db.run(`CREATE TABLE verification_tokens (
    id text PRIMARY KEY NOT NULL, user_id text NOT NULL REFERENCES users(id),
    type text NOT NULL, token text NOT NULL UNIQUE, expires_at text NOT NULL,
    used_at text, created_at text NOT NULL DEFAULT (datetime('now')))`);

  const OLD = 'oldpassword';
  let n = 0;
  async function seed(opts: { usedAt?: string | null; expired?: boolean } = {}) {
    n++;
    const userId = `u${n}`;
    await db.insert(users).values({
      id: userId, email: `u${n}@test.com`, passwordHash: hashPassword(OLD),
      name: 'U', role: 'patient',
    });
    const { raw, hash } = generateToken();
    const expiresAt = new Date(Date.now() + (opts.expired ? -3600_000 : 3600_000)).toISOString();
    await db.insert(verificationTokens).values({
      id: `t${n}`, userId, type: 'password_reset', token: hash, expiresAt,
      usedAt: opts.usedAt ?? null,
    });
    return { userId, tokenId: `t${n}`, raw };
  }
  const state = async (userId: string, tokenId: string) => {
    const [u] = await db.select().from(users).where(eq(users.id, userId));
    const [t] = await db.select().from(verificationTokens).where(eq(verificationTokens.id, tokenId));
    return { hash: u.passwordHash, usedAt: t.usedAt };
  };
  const post = (body: unknown, raw = false) =>
    POST(new Request('http://localhost/api/auth/reset-password', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: raw ? (body as string) : JSON.stringify(body),
    }));
  const NEW = 'newpassword1';

  console.log('\nvalid reset');
  {
    const s = await seed();
    const before = await state(s.userId, s.tokenId);
    const res = await post({ token: s.raw, password: NEW });
    const json = await res.json();
    const after = await state(s.userId, s.tokenId);
    assert(res.status === 200 && json.message === 'Contraseña actualizada exitosamente', '200 + message');
    assert(after.hash !== before.hash && verifyPassword(NEW, after.hash) && !verifyPassword(OLD, after.hash), 'password changed; new verifies');
    assert(before.usedAt === null && after.usedAt !== null, 'token marked used');
  }

  async function rejected(label: string, status: number, msg: string, body: unknown, s: Awaited<ReturnType<typeof seed>>, raw = false) {
    const before = await state(s.userId, s.tokenId);
    const res = await post(body, raw);
    const json = await res.json();
    const after = await state(s.userId, s.tokenId);
    assert(res.status === status && json.error === msg, `${label} → ${status} "${msg}" (got ${res.status} "${json.error}")`);
    assert(after.hash === before.hash && after.usedAt === before.usedAt, `${label}: hash and usedAt unchanged`);
  }

  console.log('\nrejections');
  {
    const s = await seed();
    await rejected('unknown token', 404, 'Token inválido', { token: 'nope', password: NEW }, s);
  }
  {
    const s = await seed({ usedAt: '2020-01-01T00:00:00.000Z' });
    await rejected('used token', 410, 'Token ya utilizado', { token: s.raw, password: NEW }, s);
  }
  {
    const s = await seed({ expired: true });
    await rejected('expired token', 410, 'Token expirado. Solicitá un nuevo enlace.', { token: s.raw, password: NEW }, s);
  }
  const SHORT = 'La contraseña debe tener al menos 6 caracteres';
  {
    const s = await seed();
    await rejected('short password', 400, SHORT, { token: s.raw, password: '12345' }, s);
    await rejected('non-string password (number)', 400, SHORT, { token: s.raw, password: 1234567 }, s);
    await rejected('non-string password (array)', 400, SHORT, { token: s.raw, password: ['abcdefg'] }, s);
    await rejected('missing password', 400, SHORT, { token: s.raw }, s);
    await rejected('non-string token (number)', 400, 'Token es requerido', { token: 123, password: NEW }, s);
    await rejected('non-string token (object)', 400, 'Token es requerido', { token: { a: 1 }, password: NEW }, s);
    await rejected('empty token', 400, 'Token es requerido', { token: '', password: NEW }, s);
    await rejected('malformed JSON', 400, 'JSON inválido', '{not json', s, true);
    await rejected('null body', 400, SHORT, null, s);
    await rejected('empty object (password checked first)', 400, SHORT, {}, s);
    await rejected('empty token + short password (password first)', 400, SHORT, { token: '', password: '123' }, s);
    await rejected('empty token + valid password', 400, 'Token es requerido', { token: '', password: 'validpass' }, s);
    await rejected('missing token + valid password', 400, 'Token es requerido', { password: 'validpass' }, s);
    await rejected('non-string token + non-string password (password first)', 400, SHORT, { token: 1, password: 2 }, s);
  }

  console.log('\nconcurrent same token');
  {
    const s = await seed();
    const [a, b] = await Promise.all([
      post({ token: s.raw, password: 'concurrentA1' }),
      post({ token: s.raw, password: 'concurrentB2' }),
    ]);
    const ja = await a.json();
    const jb = await b.json();
    const statuses = [a.status, b.status].sort();
    assert(statuses[0] === 200 && statuses[1] === 410, `exactly one 200 and one 410 (got ${statuses})`);
    const loser = a.status === 410 ? ja : jb;
    assert(loser.error === 'Token ya utilizado', 'loser gets "Token ya utilizado"');
    const after = await state(s.userId, s.tokenId);
    const winnerPw = a.status === 200 ? 'concurrentA1' : 'concurrentB2';
    const loserPw = a.status === 200 ? 'concurrentB2' : 'concurrentA1';
    assert(verifyPassword(winnerPw, after.hash) && !verifyPassword(loserPw, after.hash), 'only winner password stored');
  }

  console.log('\npassword update failure rolls back token consumption');
  {
    const s = await seed();
    await db.run(`CREATE TRIGGER fail_pw BEFORE UPDATE OF password_hash ON users
      WHEN OLD.id = '${s.userId}' BEGIN SELECT RAISE(ABORT, 'forced failure'); END`);
    const before = await state(s.userId, s.tokenId);
    const origErr = console.error;
    console.error = () => {};
    const res = await post({ token: s.raw, password: NEW });
    console.error = origErr;
    const after = await state(s.userId, s.tokenId);
    assert(res.status === 500, 'forced failure → 500');
    assert(after.usedAt === null && before.usedAt === null, 'token still unused');
    assert(after.hash === before.hash, 'password hash unchanged');
    await db.run('DROP TRIGGER fail_pw');
    const retry = await post({ token: s.raw, password: NEW });
    assert(retry.status === 200, 'token usable again after failure');
  }

  console.log('\nsendPasswordResetEmail does not log PII');
  {
    const { sendPasswordResetEmail } = await import('@/lib/email/password-reset');
    const EMAIL = 'victim.person@example.com';
    const RAW = 'raw-token-abc-123-secret';
    const realFetch = globalThis.fetch;
    const realLog = console.log, realErr = console.error, realWarn = console.warn, realInfo = console.info;
    for (const mode of ['api-error', 'network-throw'] as const) {
      const lines: string[] = [];
      const cap = (...a: unknown[]) => { lines.push(a.map((x) => { try { return typeof x === 'string' ? x : JSON.stringify(x) + String((x as Error)?.stack ?? ''); } catch { return String(x); } }).join(' ')); };
      console.log = console.error = console.warn = console.info = cap;
      globalThis.fetch = (async () => {
        if (mode === 'network-throw') throw new Error('boom');
        return new Response(JSON.stringify({ name: 'validation_error', message: 'Invalid from', statusCode: 422 }), { status: 422, headers: { 'content-type': 'application/json' } });
      }) as typeof fetch;
      let result: { success: boolean; error?: string } | undefined;
      try { result = await sendPasswordResetEmail(EMAIL, RAW, 'Victim Person'); }
      finally {
        globalThis.fetch = realFetch;
        console.log = realLog; console.error = realErr; console.warn = realWarn; console.info = realInfo;
      }
      const all = lines.join('\n');
      assert(result?.success === false && typeof result.error === 'string', `${mode}: returns { success:false, error }`);
      assert(!all.includes(EMAIL) && !all.includes('victim.person') && !all.includes(RAW) && !all.includes('Victim Person'), `${mode}: logs contain no email, name or raw token`);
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
