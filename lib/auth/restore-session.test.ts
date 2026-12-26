/** Run with: npx tsx lib/auth/restore-session.test.ts */
import { restoreSessionWithRetry } from './restore-session';
import type { MeResult } from './me-response';

let failed = 0;
function assert(c: boolean, label: string) {
  if (c) console.log(`  ✅ ${label}`);
  else { console.log(`  ❌ ${label}`); failed++; }
}

const session: MeResult = { kind: 'session', user: { id: 'u1', email: 'a@b.c', name: 'A', role: 'patient' }, professional: null };
const anon: MeResult = { kind: 'anonymous' };
const err: MeResult = { kind: 'error' };

function script(steps: Array<MeResult | 'throw'>) {
  let calls = 0;
  const waits: number[] = [];
  return {
    fetchMe: async () => {
      const s = steps[calls++];
      if (s === 'throw') throw new Error('network');
      return s;
    },
    sleep: async (ms: number) => { waits.push(ms); },
    get calls() { return calls; },
    waits,
  };
}

async function main() {
  let s = script([session]);
  let r = await restoreSessionWithRetry(s.fetchMe, { sleep: s.sleep });
  assert(r?.kind === 'session' && s.calls === 1 && s.waits.length === 0, 'session on 1st try: 1 call, no waits');

  s = script([err, err, session]);
  r = await restoreSessionWithRetry(s.fetchMe, { sleep: s.sleep });
  assert(r?.kind === 'session' && s.calls === 3 && s.waits.join() === '1000,2000', 'error,error,session: 3 calls, waits 1000/2000');

  s = script(['throw', anon]);
  r = await restoreSessionWithRetry(s.fetchMe, { sleep: s.sleep });
  assert(r?.kind === 'anonymous' && s.calls === 2 && s.waits.join() === '1000', 'network throw then anonymous: 2 calls');

  s = script([err, err, err]);
  r = await restoreSessionWithRetry(s.fetchMe, { sleep: s.sleep });
  assert(r?.kind === 'error' && s.calls === 3 && s.waits.join() === '1000,2000', '3 errors -> final error, 3 calls');

  s = script(['throw', 'throw', 'throw']);
  r = await restoreSessionWithRetry(s.fetchMe, { sleep: s.sleep });
  assert(r?.kind === 'error' && s.calls === 3, '3 network throws -> final error');

  s = script([anon]);
  r = await restoreSessionWithRetry(s.fetchMe, { sleep: s.sleep });
  assert(r?.kind === 'anonymous' && s.calls === 1 && s.waits.length === 0, 'anonymous not retried');

  s = script([err, session]);
  let cancelled = false;
  r = await restoreSessionWithRetry(s.fetchMe, {
    sleep: async (ms) => { s.waits.push(ms); cancelled = true; },
    isCancelled: () => cancelled,
  });
  assert(r === null && s.calls === 1, 'cancelled during wait: no further calls, returns null');

  s = script([session]);
  r = await restoreSessionWithRetry(s.fetchMe, { sleep: s.sleep, isCancelled: () => true });
  assert(r === null && s.calls === 0, 'cancelled before start: no calls');

  s = script([session]);
  cancelled = false;
  const fm = async () => { const x = await s.fetchMe(); cancelled = true; return x; };
  r = await restoreSessionWithRetry(fm, { sleep: s.sleep, isCancelled: () => cancelled });
  assert(r === null, 'cancelled while fetch in flight: result discarded (null)');

  if (failed) { console.log(`\n${failed} failed`); process.exitCode = 1; } else console.log('\nall passed');
}
main();
