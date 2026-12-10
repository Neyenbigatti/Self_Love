import { randomUUID, createHash } from 'node:crypto';
import { db } from '@/lib/db';
import { users, verificationTokens } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { env } from '@/lib/env';

/**
 * Generate a raw verification token and its SHA-256 hash.
 * The raw token is sent via email; only the hash is stored in DB.
 */
export function generateToken(): { raw: string; hash: string } {
  const raw = randomUUID();
  const hash = createHash('sha256').update(raw).digest('hex');
  return { raw, hash };
}

/**
 * Parse a DB timestamp into epoch milliseconds.
 * SQLite `datetime('now')` yields UTC as `YYYY-MM-DD HH:MM:SS` with no timezone
 * marker, which JS would otherwise interpret as local time. Strings that already
 * carry a Z or offset are parsed as-is.
 */
export function parseDbTimestamp(value: string): number {
  const trimmed = value.trim();
  const hasTimezone = /(Z|[+-]\d{2}(:?\d{2})?)$/i.test(trimmed.replace(/^\d{4}-\d{2}-\d{2}/, ''));
  const normalized = hasTimezone ? trimmed : `${trimmed.replace(' ', 'T')}Z`;
  return new Date(normalized).getTime();
}

/**
 * Hash a raw token for comparison with stored hash.
 */
export function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

/**
 * Verify a raw token against the stored hash.
 * Returns the token row if valid, or null if not found/invalid/used/expired.
 */
export async function verifyTokenInDb(
  raw: string,
  type: 'email_verification' | 'password_reset',
): Promise<{
  id: string;
  userId: string;
  expiresAt: string;
  usedAt: string | null;
} | null> {
  const hashed = hashToken(raw);

  const [row] = await db
    .select({
      id: verificationTokens.id,
      userId: verificationTokens.userId,
      expiresAt: verificationTokens.expiresAt,
      usedAt: verificationTokens.usedAt,
    })
    .from(verificationTokens)
    .where(
      and(
        eq(verificationTokens.token, hashed),
        eq(verificationTokens.type, type),
      ),
    )
    .limit(1);

  return row ?? null;
}

/**
 * Get the latest verification token for a user (to check cooldown or invalidate).
 */
export async function getLatestToken(
  userId: string,
  type: 'email_verification' | 'password_reset',
) {
  const rows = await db
    .select()
    .from(verificationTokens)
    .where(
      and(
        eq(verificationTokens.userId, userId),
        eq(verificationTokens.type, type),
      ),
    )
    .orderBy(verificationTokens.createdAt)
    .limit(1);

  return rows[0] ?? null;
}

/**
 * Check if a user's email is verified. Source of truth is users.emailVerified;
 * verification_tokens.usedAt is NOT used (it also marks invalidated tokens).
 */
export async function isEmailVerified(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ emailVerified: users.emailVerified })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  return row?.emailVerified === true;
}
