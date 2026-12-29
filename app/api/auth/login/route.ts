import { NextResponse } from 'next/server';
import { INTERNAL_SERVER_ERROR_MESSAGE } from '@/lib/api/errors';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { verifyPassword, createToken, sessionCookieOptions } from '@/lib/auth';
import {
  enforceRateLimit,
  getClientIp,
  rateLimitKey,
  resetRateLimit,
  RATE_LIMITS,
} from '@/lib/security/rate-limit';

export async function POST(request: Request) {
  try {
    // ── Rate limit (per IP) — before any body parsing / hashing ─────────
    const ipLimited = await enforceRateLimit('login:ip', getClientIp(request), RATE_LIMITS.loginIp);
    if (ipLimited) return ipLimited;

    const body = await request.json();
    const { email, password } = body;

    // ── Validation ──────────────────────────────────────────────────────
    if (!email?.trim()) {
      return NextResponse.json({ error: 'El email es obligatorio' }, { status: 400 });
    }
    if (!password) {
      return NextResponse.json(
        { error: 'La contraseña es obligatoria' },
        { status: 400 },
      );
    }

    // ── Rate limit (per normalized email) ───────────────────────────────
    // Counted up-front with one atomic upsert (so parallel guesses cannot slip
    // past a check-then-increment race); the counter is reset below once the
    // password is verified, so effectively only FAILED attempts accumulate.
    const normalizedEmail = email.trim().toLowerCase();
    const emailLimited = await enforceRateLimit('login:email', normalizedEmail, RATE_LIMITS.loginEmail);
    if (emailLimited) return emailLimited;

    // ── Find user ───────────────────────────────────────────────────────
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    // Same message for non-existent user or wrong password (anti-enumeration)
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: 'Credenciales inválidas' },
        { status: 401 },
      );
    }

    // Correct password → forget this email's failed-attempt counter
    await resetRateLimit(rateLimitKey('login:email', normalizedEmail));

    // ── Check email verified ────────────────────────────────────────────
    if (!user.emailVerified) {
      return NextResponse.json(
        {
          error: 'Verificá tu email antes de iniciar sesión',
          email: user.email,
        },
        { status: 403 },
      );
    }

    // ── Create session ──────────────────────────────────────────────────
    const token = await createToken({
      sub: user.id,
      role: user.role,
      sessionVersion: user.sessionVersion,
    });

    const response = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        phone: user.phone,
        avatar: user.avatar,
        title: user.title,
        clinicName: user.clinicName,
      },
    });

    response.cookies.set('session', token, sessionCookieOptions());

    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: INTERNAL_SERVER_ERROR_MESSAGE },
      { status: 500 },
    );
  }
}
