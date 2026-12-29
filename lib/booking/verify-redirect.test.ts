/**
 * Run with: npx tsx lib/booking/verify-redirect.test.ts
 */
import { buildVerifyUrl, carriedRedirect } from './verify-redirect';

let passed = 0;
let failed = 0;
function assert(c: boolean, label: string) {
  if (c) { console.log(`  ✅ ${label}`); passed++; }
  else { console.log(`  ❌ ${label}`); failed++; }
}

const A = 'http://x.test';
const P = '/patient/book?service=1&date=2025-01-02';
assert(carriedRedirect(P) === P, 'valid patient path accepted');
for (const bad of ['https://evil.com', '//evil.com', '/dashboard', '/\\evil', '/\\evil.com', 'patient', '', 5, null, undefined, '/patient/../dashboard']) {
  assert(carriedRedirect(bad) === null, `rejected: ${JSON.stringify(bad)}`);
}
assert(buildVerifyUrl(A, 'tok') === 'http://x.test/api/auth/verify-email?token=tok', 'no redirect → unchanged URL');
assert(buildVerifyUrl(A, 'tok', 'https://evil.com') === 'http://x.test/api/auth/verify-email?token=tok', 'invalid redirect → unchanged URL');
assert(buildVerifyUrl(A, 'tok', P) === `http://x.test/api/auth/verify-email?token=tok&redirect=${encodeURIComponent(P)}`, 'valid redirect → encoded');

console.log(`\n  ${passed}/${passed + failed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
