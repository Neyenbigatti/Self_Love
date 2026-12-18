export interface LatestRequest {
  signal: AbortSignal;
  /** True only while no newer request has begun and the guard was not cancelled. */
  isLatest: () => boolean;
}

/** Tracks the latest in-flight request; starting a new one aborts the previous. */
export function createLatestRequestGuard() {
  let current: AbortController | null = null;
  return {
    begin(): LatestRequest {
      current?.abort();
      const controller = new AbortController();
      current = controller;
      return {
        signal: controller.signal,
        isLatest: () => current === controller,
      };
    },
    cancel() {
      current?.abort();
      current = null;
    },
  };
}
