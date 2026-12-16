/**
 * Shared scaffolding for rate-limit tests. IMPORT THIS FIRST in a test file:
 * it points TURSO_DB_URL at a throw-away temp DB before '@/lib/db' is loaded.
 * Not imported by application code.
 */
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { pathToFileURL } from 'url';

const dir = mkdtempSync(join(tmpdir(), 'selflove-rl-'));
process.env.TURSO_DB_URL = pathToFileURL(join(dir, 'test.db')).href;
delete process.env.TURSO_AUTH_TOKEN;
process.env.JWT_SECRET ??= 'test-secret-test-secret-test-secret-123';
process.env.RESEND_API_KEY ??= 're_test_dummy';

let passed = 0;
let failed = 0;
export function assert(c: boolean, label: string) {
  if (c) { console.log(`  ✅ ${label}`); passed++; }
  else { console.log(`  ❌ ${label}`); failed++; }
}

export async function createSchema(db: { run: (q: string) => Promise<unknown> }) {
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
  await db.run(`CREATE TABLE rate_limits (
    key text PRIMARY KEY NOT NULL, count integer NOT NULL,
    window_start integer NOT NULL, expires_at integer NOT NULL)`);
}

/** Replace global fetch (used by the Resend SDK) with a counting stub. */
export function stubFetch() {
  const state = { calls: 0 };
  globalThis.fetch = (async () => {
    state.calls++;
    return new Response(JSON.stringify({ id: 'stub' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
  return state;
}

/** Expire every stored rate-limit window (simulates the window passing). */
export async function expireAllWindows(db: { run: (q: string) => Promise<unknown> }) {
  await db.run('UPDATE rate_limits SET expires_at = 1');
}

export const MESSAGE_15 = 'Demasiados intentos. Probá de nuevo en 15 minutos.';
export const MESSAGE_60 = 'Demasiados intentos. Probá de nuevo en 60 minutos.';

/** Assert a 429 rate-limit response with exact message and sane Retry-After. */
export async function assertLimited(res: Response, message: string, maxSeconds: number, label: string) {
  const json = await res.json();
  const ra = Number(res.headers.get('Retry-After'));
  assert(res.status === 429, `${label}: status 429 (got ${res.status})`);
  assert(json.error === message, `${label}: message "${message}" (got "${json.error}")`);
  assert(Number.isInteger(ra) && ra > maxSeconds - 10 && ra <= maxSeconds, `${label}: Retry-After ~${maxSeconds} (got ${res.headers.get('Retry-After')})`);
}

export function finish() {
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* db handle may linger on Windows */ }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}
