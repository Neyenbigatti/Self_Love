import type { MeResult } from './me-response';

export interface RestoreOptions {
  /** Waits between attempts; attempts = delays.length + 1. Default: 1s, 2s (3 attempts). */
  delays?: number[];
  sleep?: (ms: number) => Promise<void>;
  isCancelled?: () => boolean;
}

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * First-load session restore with bounded retry. Retries only on 'error'
 * results or thrown (network) failures; 'session' and 'anonymous' are final.
 * Returns null if cancelled; after all attempts fail, returns { kind: 'error' }.
 */
export async function restoreSessionWithRetry(
  fetchMe: () => Promise<MeResult>,
  { delays = [1000, 2000], sleep = defaultSleep, isCancelled = () => false }: RestoreOptions = {},
): Promise<MeResult | null> {
  for (let attempt = 0; attempt <= delays.length; attempt++) {
    if (isCancelled()) return null;
    let result: MeResult;
    try {
      result = await fetchMe();
    } catch {
      result = { kind: 'error' };
    }
    if (isCancelled()) return null;
    if (result.kind !== 'error') return result;
    if (attempt === delays.length) return result;
    await sleep(delays[attempt]);
  }
  return { kind: 'error' };
}
