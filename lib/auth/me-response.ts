/** Pure mapping of a /api/auth/me HTTP response to session state. */

export interface MeUser {
  id: string;
  email: string;
  name: string;
  role: 'patient' | 'professional';
  phone?: string | null;
  avatar?: string | null;
  title?: string | null;
  clinicName?: string | null;
}

export interface MeProfessional {
  name: string;
  title: string | null;
}

export type MeResult =
  | { kind: 'session'; user: MeUser; professional: MeProfessional | null }
  | { kind: 'anonymous' }
  | { kind: 'error' };

/**
 * - session: OK response carrying a valid user
 * - anonymous: definitively logged out (401, or OK with no user)
 * - error: unusable response (5xx, bad body); callers keep their current state
 */
export function interpretMeResponse(ok: boolean, status: number, body: unknown): MeResult {
  if (status === 401) return { kind: 'anonymous' };
  if (!ok) return { kind: 'error' };
  if (typeof body !== 'object' || body === null) return { kind: 'error' };

  const data = body as { user?: unknown; professional?: MeProfessional | null };
  if (data.user === undefined || data.user === null) return { kind: 'anonymous' };

  const u = data.user as Partial<MeUser>;
  if (typeof u !== 'object' || typeof u.id !== 'string' || !u.id) return { kind: 'error' };

  return { kind: 'session', user: data.user as MeUser, professional: data.professional ?? null };
}
