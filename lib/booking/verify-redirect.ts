/**
 * Booking redirect carried inside the verification email link, so it survives
 * opening the link in another tab, browser or device. Pure; always re-validated.
 */
import { safeRedirectPath } from '@/lib/auth/safe-redirect';

/** Valid patient-area relative path, or null (invalid input is silently dropped). */
export function carriedRedirect(raw: unknown): string | null {
  return safeRedirectPath(raw, 'patient');
}

/** Verification link; appends `&redirect=<encoded>` only when `redirect` is a valid patient path. */
export function buildVerifyUrl(appUrl: string, rawToken: string, redirect?: unknown): string {
  const url = `${appUrl}/api/auth/verify-email?token=${rawToken}`;
  const safe = carriedRedirect(redirect);
  return safe ? `${url}&redirect=${encodeURIComponent(safe)}` : url;
}
