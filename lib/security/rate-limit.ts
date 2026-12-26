/**
 * DB-backed fixed-window rate limiting (table `rate_limits`, Turso/libSQL).
 *
 * - One row per key: { count, window_start, expires_at } (epoch ms).
 * - `checkRateLimit` is ONE atomic upsert (INSERT … ON CONFLICT DO UPDATE … RETURNING),
 *   so concurrent requests count exactly — no read-modify-write, no transaction.
 *   Every call counts as one hit, including blocked ones; the window is fixed from
 *   its first hit, so blocked requests do not extend it.
 * - FAIL OPEN: if the rate-limit DB call throws, the request is allowed and a
 *   PII-free error is logged. Availability of login/registration is preferred over
 *   blocking everyone when the limiter storage is down.
 * - Expired rows are purged opportunistically (bounded batch, ~1 in 20 calls).
 */
import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';
import { db } from '@/lib/db';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

/** All rate-limit policies live here. */
export const RATE_LIMITS = {
  /** Every login attempt from an IP. */
  loginIp: { limit: 20, windowMs: 15 * MINUTE },
  /** Failed login attempts per email (counter is reset on successful password check). */
  loginEmail: { limit: 5, windowMs: 15 * MINUTE },
  registerIp: { limit: 5, windowMs: HOUR },
  forgotPasswordIp: { limit: 10, windowMs: HOUR },
  forgotPasswordEmail: { limit: 3, windowMs: HOUR },
  resendVerificationIp: { limit: 10, windowMs: HOUR },
  /** Public free-slots lookup (landing picker): every call from an IP. */
  publicSlotsIp: { limit: 60, windowMs: 10 * MINUTE },
} as const;

/** Probability of running an expired-row purge on a given check. */
const PURGE_PROBABILITY = 0.05;
/** Max rows deleted per purge, to keep the cost bounded. */
const PURGE_BATCH = 100;

export interface RateLimitResult {
  allowed: boolean;
  /** Seconds until the window resets (0 when allowed). */
  retryAfterSeconds: number;
}

/**
 * Client IP: RIGHTMOST non-empty `x-forwarded-for` entry, then `x-real-ip`, else 'unknown'.
 *
 * Proxies append to XFF, so the leftmost entries are client-controlled and spoofable
 * (rotating them would dodge the limiter). The rightmost entry is the one added by the
 * closest trusted proxy. On Vercel, XFF is overwritten with a single client IP, so
 * rightmost = client. If deployed behind additional trusted proxies, revisit this.
 */
export function getClientIp(request: Request): string {
  const entries = (request.headers.get('x-forwarded-for') ?? '')
    .split(',')
    .map((e) => e.trim())
    .filter(Boolean);
  const forwarded = entries[entries.length - 1];
  if (forwarded) return forwarded;
  const real = request.headers.get('x-real-ip')?.trim();
  if (real) return real;
  return 'unknown';
}

/** Build a storage key; the identifier is hashed so no email/IP is stored in clear. */
export function rateLimitKey(scope: string, identifier: string): string {
  return `${scope}:${createHash('sha256').update(identifier).digest('hex').slice(0, 32)}`;
}

function logFailure(action: string, error: unknown) {
  // Deliberately no key / email / IP / SQL params in the log.
  const code = (error as { code?: unknown } | null)?.code;
  console.error(`Rate limit ${action} failed (failing open):`, {
    name: error instanceof Error ? error.name : 'unknown',
    code: typeof code === 'string' ? code : undefined,
  });
}

/** Delete up to PURGE_BATCH expired rows. Never throws. */
export async function purgeExpiredRateLimits(now: number = Date.now()): Promise<void> {
  try {
    await db.run(
      sql`DELETE FROM rate_limits WHERE key IN (SELECT key FROM rate_limits WHERE expires_at <= ${now} LIMIT ${PURGE_BATCH})`,
    );
  } catch (error) {
    logFailure('purge', error);
  }
}

/**
 * Count one hit for `key` and report whether it is within `limit` hits per `windowMs`.
 * `now` is injectable for tests.
 */
export async function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now: number = Date.now(),
): Promise<RateLimitResult> {
  try {
    const rows = await db.all<{ count: number; expires_at: number }>(sql`
      INSERT INTO rate_limits (key, count, window_start, expires_at)
      VALUES (${key}, 1, ${now}, ${now + windowMs})
      ON CONFLICT(key) DO UPDATE SET
        count = CASE WHEN rate_limits.expires_at <= ${now} THEN 1 ELSE rate_limits.count + 1 END,
        window_start = CASE WHEN rate_limits.expires_at <= ${now} THEN ${now} ELSE rate_limits.window_start END,
        expires_at = CASE WHEN rate_limits.expires_at <= ${now} THEN ${now + windowMs} ELSE rate_limits.expires_at END
      RETURNING count, expires_at
    `);
    const row = rows[0];
    if (!row) throw new Error('rate_limits upsert returned no row');

    if (Math.random() < PURGE_PROBABILITY) await purgeExpiredRateLimits(now);

    const count = Number(row.count);
    if (count <= limit) return { allowed: true, retryAfterSeconds: 0 };
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((Number(row.expires_at) - now) / 1000)),
    };
  } catch (error) {
    logFailure('check', error);
    return { allowed: true, retryAfterSeconds: 0 };
  }
}

/** Forget a key (e.g. failed-login counter after a successful login). Never throws. */
export async function resetRateLimit(key: string): Promise<void> {
  try {
    await db.run(sql`DELETE FROM rate_limits WHERE key = ${key}`);
  } catch (error) {
    logFailure('reset', error);
  }
}

/** Standard 429 response: Spanish message + Retry-After (seconds). */
export function rateLimitedResponse(retryAfterSeconds: number): NextResponse {
  const seconds = Math.max(1, Math.ceil(retryAfterSeconds));
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return NextResponse.json(
    { error: `Demasiados intentos. Probá de nuevo en ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}.` },
    { status: 429, headers: { 'Retry-After': String(seconds) } },
  );
}

/**
 * Convenience for routes: returns a 429 response if `identifier` is over the policy,
 * otherwise null.
 */
export async function enforceRateLimit(
  scope: string,
  identifier: string,
  policy: { limit: number; windowMs: number },
): Promise<NextResponse | null> {
  const result = await checkRateLimit(rateLimitKey(scope, identifier), policy.limit, policy.windowMs);
  return result.allowed ? null : rateLimitedResponse(result.retryAfterSeconds);
}
