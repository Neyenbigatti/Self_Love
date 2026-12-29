import { NextResponse } from 'next/server';
import { INTERNAL_SERVER_ERROR_MESSAGE } from '@/lib/api/errors';
import { randomUUID } from 'node:crypto';
import { db } from '@/lib/db';
import { users, verificationTokens } from '@/lib/db/schema';
import { eq, and, sql } from 'drizzle-orm';
import { generateToken } from '@/lib/auth/tokens';
import { sendPasswordResetEmail } from '@/lib/email/password-reset';
import { env } from '@/lib/env';
import { enforceRateLimit, getClientIp, RATE_LIMITS } from '@/lib/security/rate-limit';

export async function POST(request: Request) {
  try {
    // ── Rate limit (per IP) ──────────────────────────────────────────────
    const ipLimited = await enforceRateLimit('forgot:ip', getClientIp(request), RATE_LIMITS.forgotPasswordIp);
    if (ipLimited) return ipLimited;

    const body = await request.json();
    const { email } = body;

    if (!email?.trim()) {
      return NextResponse.json({ error: 'El email es obligatorio' }, { status: 400 });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // ── Rate limit (per email) — applied BEFORE the user lookup so the
    // response is identical whether or not the email exists (anti-enumeration)
    const emailLimited = await enforceRateLimit('forgot:email', normalizedEmail, RATE_LIMITS.forgotPasswordEmail);
    if (emailLimited) return emailLimited;

    // ── Find user (anti-enumeration: return 200 regardless) ──────────────
    const [user] = await db
      .select({ id: users.id, name: users.name, email: users.email })
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    // If user does not exist → return 200 (identical message, no email sent)
    if (!user) {
      return NextResponse.json({
        message: 'Si el email está registrado, recibirás un enlace',
      });
    }

    // ── Invalidate ALL active password_reset tokens for this user ────────
    await db
      .update(verificationTokens)
      .set({ usedAt: new Date().toISOString() })
      .where(
        and(
          eq(verificationTokens.userId, user.id),
          eq(verificationTokens.type, 'password_reset'),
          sql`${verificationTokens.usedAt} IS NULL`,
        ),
      );

    // ── Generate new token ───────────────────────────────────────────────
    const { raw, hash } = generateToken();
    const expiresAt = new Date(
      Date.now() + env.RESET_TOKEN_EXPIRY_HOURS * 60 * 60 * 1000,
    ).toISOString();

    await db.insert(verificationTokens).values({
      id: randomUUID(),
      userId: user.id,
      type: 'password_reset',
      token: hash,
      expiresAt,
    });

    // ── Send email ───────────────────────────────────────────────────────
    const emailResult = await sendPasswordResetEmail(user.email, raw, user.name);

    if (!emailResult.success) {
      console.error('Forgot password: email send failed', emailResult.error);
    }

    return NextResponse.json({
      message: 'Si el email está registrado, recibirás un enlace',
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    return NextResponse.json(
      { error: INTERNAL_SERVER_ERROR_MESSAGE },
      { status: 500 },
    );
  }
}
