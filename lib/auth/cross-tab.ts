// Pure logic for cross-tab auth sync. Messages carry only a type, a timestamp
// and a random per-tab id (to ignore own messages) — never tokens or user data.

export const AUTH_CHANNEL_NAME = 'selflove-auth';
export const AUTH_STORAGE_KEY = 'selflove-auth-event';

export type AuthMessageType = 'login' | 'logout';

export interface AuthMessage {
  type: AuthMessageType;
  ts: number;
  sender: string;
}

export type CrossTabAction =
  | { kind: 'ignore' }
  | { kind: 'refresh'; leaveAuthPages: boolean };

export function encodeAuthMessage(type: AuthMessageType, sender: string, ts: number): string {
  return JSON.stringify({ type, ts, sender } satisfies AuthMessage);
}

/** Accepts a raw string or an already-decoded object; returns null if invalid. */
export function parseAuthMessage(raw: unknown): AuthMessage | null {
  let value: unknown = raw;
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!value || typeof value !== 'object') return null;
  const { type, ts, sender } = value as Record<string, unknown>;
  if (type !== 'login' && type !== 'logout') return null;
  if (typeof ts !== 'number' || !Number.isFinite(ts)) return null;
  if (typeof sender !== 'string' || sender.length === 0) return null;
  return { type, ts, sender };
}

export function shouldIgnoreOwnMessage(msg: AuthMessage, selfId: string): boolean {
  return msg.sender === selfId;
}

export function decideCrossTabAction(raw: unknown, selfId: string): CrossTabAction {
  const msg = parseAuthMessage(raw);
  if (!msg || shouldIgnoreOwnMessage(msg, selfId)) return { kind: 'ignore' };
  return { kind: 'refresh', leaveAuthPages: msg.type === 'login' };
}
