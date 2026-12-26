/**
 * Pending booking redirect that must survive register → verify email → login.
 * Stored client-side only (the verification email/token contract is untouched).
 * Pure: takes a Storage-like object so it can be tested without a DOM.
 */
import { safeRedirectPath, type RedirectRole } from '@/lib/auth/safe-redirect';

export const PENDING_REDIRECT_KEY = 'selflove:pending-booking-redirect';
export const PENDING_REDIRECT_TTL_MS = 24 * 60 * 60 * 1000;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Saves a validated patient redirect with a 24 h expiry. Returns whether it was stored. */
export function savePendingRedirect(storage: StorageLike | null, redirect: unknown, now: number): boolean {
  if (!storage) return false;
  const safe = safeRedirectPath(redirect, 'patient');
  if (!safe) return false;
  try {
    storage.setItem(PENDING_REDIRECT_KEY, JSON.stringify({ redirect: safe, expiresAt: now + PENDING_REDIRECT_TTL_MS }));
    return true;
  } catch {
    return false;
  }
}

/** Reads and ALWAYS clears the pending redirect; returns it only if valid, unexpired and allowed for `role`. */
export function consumePendingRedirect(storage: StorageLike | null, role: RedirectRole, now: number): string | null {
  if (!storage) return null;
  let raw: string | null;
  try {
    raw = storage.getItem(PENDING_REDIRECT_KEY);
    if (raw !== null) storage.removeItem(PENDING_REDIRECT_KEY);
  } catch {
    return null;
  }
  if (raw === null) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const { redirect, expiresAt } = parsed as { redirect?: unknown; expiresAt?: unknown };
    if (typeof expiresAt !== 'number' || !Number.isFinite(expiresAt) || now >= expiresAt) return null;
    return safeRedirectPath(redirect, role);
  } catch {
    return null;
  }
}

/** localStorage when available (SSR / blocked storage → null). */
export function browserStorage(): StorageLike | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}
