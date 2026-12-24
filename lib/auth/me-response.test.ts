/** Run with: npx tsx lib/auth/me-response.test.ts */
import { interpretMeResponse } from './me-response';

let passed = 0;
let failed = 0;
function assert(c: boolean, label: string) {
  if (c) { console.log(`  ✅ ${label}`); passed++; }
  else { console.log(`  ❌ ${label}`); failed++; }
}

const user = { id: 'u1', email: 'a@b.c', name: 'A', role: 'patient' };
const pro = { name: 'Dra', title: null };

let r = interpretMeResponse(true, 200, { user, professional: pro });
assert(r.kind === 'session' && r.user.id === 'u1' && r.professional?.name === 'Dra', 'ok + user -> session with professional');

r = interpretMeResponse(true, 200, { user });
assert(r.kind === 'session' && r.professional === null, 'ok + user, no professional -> professional null');

r = interpretMeResponse(true, 200, { user: null, professional: null });
assert(r.kind === 'anonymous', 'ok + user null -> anonymous (stale user must be cleared)');

r = interpretMeResponse(false, 401, { error: 'x' });
assert(r.kind === 'anonymous', '401 -> anonymous');

r = interpretMeResponse(false, 500, { user, professional: pro });
assert(r.kind === 'error', '500 with user-looking body -> error, never a session');

r = interpretMeResponse(true, 200, { error: 'boom' });
assert(r.kind === 'anonymous', 'ok but no user field -> anonymous');

r = interpretMeResponse(true, 200, null);
assert(r.kind === 'error', 'null body -> error');

r = interpretMeResponse(true, 200, { user: { foo: 1 } });
assert(r.kind === 'error', 'malformed user -> error');

r = interpretMeResponse(false, 403, { error: 'forbidden' });
assert(r.kind === 'error', '403 -> error (not anonymous)');

r = interpretMeResponse(true, 200, { user: { id: '' } });
assert(r.kind === 'error', 'empty user id -> error');

r = interpretMeResponse(true, 200, undefined);
assert(r.kind === 'error', 'undefined body -> error');

r = interpretMeResponse(false, 500, { error: 'Error interno del servidor' });
assert(r.kind === 'error', '500 -> error, not logged out');

r = interpretMeResponse(false, 500, null);
assert(r.kind === 'error', '500 with unparseable body -> error');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
