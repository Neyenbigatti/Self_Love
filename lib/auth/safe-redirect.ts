/**
 * Open-redirect guard for `?redirect=` (pure, no DOM). Only same-origin
 * relative paths inside the logged-in role's area are accepted; anything else
 * falls back to the role's home.
 */

export type RedirectRole = 'patient' | 'professional';

const HOMES: Record<RedirectRole, string> = {
  patient: '/patient',
  professional: '/dashboard',
};

const MAX_LENGTH = 2048;
// C0 controls, DEL and C1 controls (also covers \t \r \n which browsers strip from URLs).
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;
const BASE = 'http://redirect-guard.invalid';

export function defaultHome(role: RedirectRole): string {
  return HOMES[role];
}

function hasSmuggling(value: string): boolean {
  return CONTROL_CHARS.test(value) || value.includes('\\');
}

/** Returns a safe relative path for `role`, or null when it must be ignored. */
export function safeRedirectPath(raw: unknown, role: RedirectRole): string | null {
  if (typeof raw !== 'string') return null;
  if (!Object.hasOwn(HOMES, role)) return null;
  if (raw.length === 0 || raw.length > MAX_LENGTH) return null;
  if (hasSmuggling(raw)) return null;
  // Single leading "/" only (rejects schemes, "//host", "\host", relative paths).
  if (raw[0] !== '/' || raw[1] === '/') return null;

  // Reject encoded tricks (%2F%2F, %5C, %0d%0a, %00…) after one decoding pass.
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return null;
  }
  if (hasSmuggling(decoded) || decoded.startsWith('//')) return null;
  // Double-encoded dot segments (%252e%252e) decode to a second layer.
  try {
    const twice = decodeURIComponent(decoded);
    if (hasSmuggling(twice) || twice.startsWith('//') || /(^|\/)\.\.(\/|$)/.test(twice)) return null;
  } catch {
    return null;
  }

  let url: URL;
  try {
    url = new URL(raw, BASE);
  } catch {
    return null;
  }
  if (url.origin !== BASE) return null;

  const home = HOMES[role];
  if (url.pathname !== home && !url.pathname.startsWith(home + '/')) return null;

  return url.pathname + url.search + url.hash;
}

/** Safe redirect target for `role`, falling back to the role's home. */
export function resolveRedirect(raw: unknown, role: RedirectRole): string {
  return safeRedirectPath(raw, role) ?? (Object.hasOwn(HOMES, role) ? HOMES[role] : '/');
}
