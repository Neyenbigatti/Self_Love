'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';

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
}

// ─── Context ──────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [professional, setProfessional] = useState<ClinicProfessionalInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Restore session on mount
  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((data) => {
        if (data.user) setUser(data.user);
        setProfessional(data.professional ?? null);
      })
      .catch(() => {
        // Server unavailable — stay logged out
      })
      .finally(() => setIsLoading(false));
  }, []);

  const refreshSession = useCallback(async (): Promise<void> => {
    const res = await fetch('/api/auth/me');
    const data = await res.json();
    if (data.user) setUser(data.user);
    setProfessional(data.professional ?? null);
  }, []);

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

      setUser(data.user);
      return data.user;
    },
    [],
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
    setUser(null);
    setProfessional(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, professional, refreshSession, login, register, logout }}>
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
