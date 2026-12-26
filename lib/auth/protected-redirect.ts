export type ProtectedRole = 'patient' | 'professional';

/**
 * Where a protected layout should send the visitor, or null to stay.
 * While logging out the logout flow owns navigation, so no redirect here.
 */
export function getProtectedRedirect(opts: {
  isLoading: boolean;
  isLoggingOut: boolean;
  userRole: ProtectedRole | null;
  requiredRole: ProtectedRole;
}): '/login' | null {
  if (opts.isLoading || opts.isLoggingOut) return null;
  return opts.userRole === opts.requiredRole ? null : '/login';
}

const PROTECTED_PREFIXES = ['/dashboard', '/patient'];

/** True once the pathname is outside the protected areas, so the logging-out flag can clear. */
export function shouldResetLoggingOut(pathname: string): boolean {
  return !PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'));
}
