import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { users, verificationTokens } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { verifyTokenInDb } from '@/lib/auth/tokens';
import { env } from '@/lib/env';
import { carriedRedirect } from '@/lib/booking/verify-redirect';

/**
 * This endpoint is opened directly from the verification email, so it must
 * never answer with raw JSON: every outcome redirects to the login page
 * ("/login") with a query flag that the login UI turns into a friendly message.
 *
 *   /login?verified=1[&redirect=<path>]       → email verified just now
 *   /login?verified=already[&redirect=<path>] → token already used, account already verified
 * `redirect` is the booking path carried in the email link; it is re-validated
 * (patient area only) and dropped when invalid, so it can never be an open redirect.
 *   /login?verify_error=<reason>      → missing | invalid | used | expired | server
 */
function redirectToLogin(params: Record<string, string>) {
  // `new URL(path, base)` avoids double slashes whether APP_URL has a trailing slash or not.
  const url = new URL('/login', env.APP_URL);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  // 303: always follow with GET, and never cache the verification outcome.
  const res = NextResponse.redirect(url, 303);
  res.headers.set('Cache-Control', 'no-store');
  return res;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawToken = searchParams.get('token');
    const redirect = carriedRedirect(searchParams.get('redirect'));
    const withRedirect = (params: Record<string, string>) => (redirect ? { ...params, redirect } : params);

    if (!rawToken) {
      return redirectToLogin({ verify_error: 'missing' });
    }

    // ── Look up token ────────────────────────────────────────────────────
    const found = await verifyTokenInDb(rawToken, 'email_verification');

    if (!found) {
      return redirectToLogin({ verify_error: 'invalid' });
    }

    if (found.usedAt !== null) {
      // Token already consumed (double click, mail scanner prefetch…). If the
      // owner is already verified, the end result is what the user wanted.
      const [owner] = await db
        .select({ emailVerified: users.emailVerified })
        .from(users)
        .where(eq(users.id, found.userId))
        .limit(1);

      if (owner?.emailVerified) {
        return redirectToLogin(withRedirect({ verified: 'already' }));
      }
      return redirectToLogin({ verify_error: 'used' });
    }

    if (new Date(found.expiresAt) < new Date()) {
      return redirectToLogin({ verify_error: 'expired' });
    }

    // ── Mark user as verified (source of truth), then consume token ──────
    const now = new Date().toISOString();
    await db
      .update(users)
      .set({ emailVerified: true, emailVerifiedAt: now })
      .where(eq(users.id, found.userId));

    await db
      .update(verificationTokens)
      .set({ usedAt: now })
      .where(eq(verificationTokens.id, found.id));

    return redirectToLogin(withRedirect({ verified: '1' }));
  } catch (error) {
    console.error('Verify email error:', error);
    return redirectToLogin({ verify_error: 'server' });
  }
}
