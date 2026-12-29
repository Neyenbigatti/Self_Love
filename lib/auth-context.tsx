'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode,
} from 'react';
import { usePathname } from 'next/navigation';
import { shouldResetLoggingOut } from '@/lib/auth/protected-redirect';
import { interpretMeResponse, type MeResult } from '@/lib/auth/me-response';
import { restoreSessionWithRetry } from '@/lib/auth/restore-session';
import {
  AUTH_CHANNEL_NAME,
  AUTH_STORAGE_KEY,
  decideCrossTabAction,
  encodeAuthMessage,
  type AuthMessageType,
} from '@/lib/auth/cross-tab';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: 'patient' | 'professional';
  phone?: string | null;
  avatar?: string | null;
  title?: string | null;
  clinicName?: string | null;
}

/** Clinic professional display info (only returned by /api/auth/me for patients) */
export interface ClinicProfessionalInfo {
  name: string;
  title: string | null;
}

/** Enhanced auth error preserving API response details for UI handling */
export class AuthError extends Error {
  status: number;
  email?: string;

  constructor(message: string, status: number, email?: string) {
    super(message);
    this.name = 'AuthError';
    this.status = status;
    this.email = email;
  }
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  /** Clinic professional display info from /api/auth/me (patients only; null until loaded) */
  professional: ClinicProfessionalInfo | null;
  /** Re-fetches /api/auth/me and updates user + professional. Rejects on network/parse failure. */
  refreshSession: () => Promise<void>;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (data: { name: string; email: string; password: string; phone?: string }) => Promise<void>;
  logout: () => Promise<void>;
  /** True from logout start until next login; layouts must not redirect to /login meanwhile. */
  isLoggingOut: boolean;
  /** Increments each time another tab logged in and this tab picked up the new session. */
  externalLoginCount: number;
}

// ─── Context ──────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextValue | null>(null);

async function fetchMe(): Promise<MeResult> {
  const res = await fetch('/api/auth/me');
  const body = await res.json().catch(() => null);
  return interpretMeResponse(res.ok, res.status, body);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [professional, setProfessional] = useState<ClinicProfessionalInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const [externalLoginCount, setExternalLoginCount] = useState(0);
  const tabIdRef = useRef<string>('');
  const channelRef = useRef<BroadcastChannel | null>(null);

  const pathname = usePathname();

  // Clear the logging-out flag once the user has left the protected areas,
  // so later anonymous visits to /dashboard or /patient redirect to /login.
  useEffect(() => {
    if (isLoggingOut && shouldResetLoggingOut(pathname)) setIsLoggingOut(false);
  }, [isLoggingOut, pathname]);

  const applyMe = useCallback((result: MeResult) => {
    if (result.kind === 'session') {
      setUser(result.user);
      setProfessional(result.professional);
    } else if (result.kind === 'anonymous') {
      setUser(null);
      setProfessional(null);
    }
    // 'error': keep current state
  }, []);

  // Restore session on mount. Transient failures (5xx / network) are retried with
  // bounded backoff while isLoading stays true; if all attempts fail we stop loading
  // with user=null (session cookie is kept, so a reload can still restore it).
  useEffect(() => {
    let cancelled = false;
    restoreSessionWithRetry(fetchMe, { isCancelled: () => cancelled }).then((result) => {
      if (cancelled || !result) return;
      applyMe(result);
      setIsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [applyMe]);

  const refreshSession = useCallback(async (): Promise<void> => {
    const result = await fetchMe();
    if (result.kind === 'error') throw new Error('No se pudo actualizar la sesión');
    applyMe(result);
  }, [applyMe]);

  const broadcast = useCallback((type: AuthMessageType) => {
    if (typeof window === 'undefined' || !tabIdRef.current) return;
    const payload = encodeAuthMessage(type, tabIdRef.current, Date.now());
    try {
      if (channelRef.current) {
        channelRef.current.postMessage(payload);
      } else {
        // Fallback: 'storage' events fire in the OTHER tabs only.
        window.localStorage.setItem(AUTH_STORAGE_KEY, payload);
        window.localStorage.removeItem(AUTH_STORAGE_KEY);
      }
    } catch {
      // Best effort only.
    }
  }, []);

  // Listen for login/logout done in other tabs. Uses fetchMe/applyMe directly,
  // so handling a message never re-broadcasts.
  useEffect(() => {
    tabIdRef.current =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    let cancelled = false;

    const handle = (raw: unknown) => {
      const action = decideCrossTabAction(raw, tabIdRef.current);
      if (action.kind === 'ignore') return;
      fetchMe()
        .then((result) => {
          if (cancelled) return;
          applyMe(result);
          if (result.kind === 'session' && action.leaveAuthPages) {
            setExternalLoginCount((n) => n + 1);
          }
        })
        .catch(() => {});
    };

    let channel: BroadcastChannel | null = null;
    let onStorage: ((e: StorageEvent) => void) | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(AUTH_CHANNEL_NAME);
      channel.onmessage = (e) => handle(e.data);
      channelRef.current = channel;
    } else {
      onStorage = (e) => {
        if (e.key === AUTH_STORAGE_KEY && e.newValue) handle(e.newValue);
      };
      window.addEventListener('storage', onStorage);
    }

    return () => {
      cancelled = true;
      if (channel) {
        channel.close();
        channelRef.current = null;
      }
      if (onStorage) window.removeEventListener('storage', onStorage);
    };
  }, [applyMe]);

  const login = useCallback(
    async (email: string, password: string): Promise<AuthUser> => {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new AuthError(data.error || 'Error al iniciar sesión', res.status, data.email);
      }

      setIsLoggingOut(false);
      setUser(data.user);
      broadcast('login');
      return data.user;
    },
    [broadcast],
  );

  const register = useCallback(
    async (data: { name: string; email: string; password: string; phone?: string }): Promise<void> => {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.error || 'Error al registrarse');
      }

      // Registration does NOT return a user or set a session
      // User must verify their email before logging in
    },
    [],
  );

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setIsLoggingOut(true);
    setUser(null);
    setProfessional(null);
    broadcast('logout');
  }, [broadcast]);

  return (
    <AuthContext.Provider value={{ user, isLoading, professional, refreshSession, login, register, logout, isLoggingOut, externalLoginCount }}>
      {children}
    </AuthContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
