/**
 * sendVerificationEmail must not log PII (email, name, raw token).
 * Run with: npx tsx lib/email/verification.test.ts
 */
process.env.TURSO_DB_URL ??= 'file:unused-verification-test.db'; // never opened: only env validation
process.env.JWT_SECRET ??= 'test-secret-test-secret-test-secret-123';
process.env.RESEND_API_KEY ??= 're_test_dummy';

export {}; // module scope (avoids global name clashes under tsc)

let passed = 0;
let failed = 0;
function assert(c: boolean, label: string) {
  if (c) { console.log(`  ✅ ${label}`); passed++; }
  else { console.log(`  ❌ ${label}`); failed++; }
}

async function main() {
  console.log('\nsendVerificationEmail does not log PII');
  const { sendVerificationEmail } = await import('./verification');
  const EMAIL = 'victim.person@example.com';
  const RAW = 'raw-token-abc-123-secret';
  const NAME = 'Victim Person';
  const realFetch = globalThis.fetch;
  const realLog = console.log, realErr = console.error, realWarn = console.warn, realInfo = console.info;
  const results: string[] = [];
  for (const mode of ['success', 'api-error', 'network-throw'] as const) {
    const lines: string[] = [];
    const cap = (...a: unknown[]) => { lines.push(a.map((x) => { try { return typeof x === 'string' ? x : JSON.stringify(x) + String((x as Error)?.stack ?? ''); } catch { return String(x); } }).join(' ')); };
    console.log = console.error = console.warn = console.info = cap;
    globalThis.fetch = (async () => {
      if (mode === 'network-throw') throw new Error('boom');
      if (mode === 'success') return new Response(JSON.stringify({ id: 'abc' }), { status: 200, headers: { 'content-type': 'application/json' } });
      return new Response(JSON.stringify({ name: 'validation_error', message: 'Invalid from', statusCode: 422 }), { status: 422, headers: { 'content-type': 'application/json' } });
    }) as typeof fetch;
    let result: { success: boolean; error?: string } | undefined;
    try { result = await sendVerificationEmail(EMAIL, NAME, RAW); }
    finally {
      globalThis.fetch = realFetch;
      console.log = realLog; console.error = realErr; console.warn = realWarn; console.info = realInfo;
    }
    const all = lines.join('\n');
    results.push(
      `${mode}: ${result?.success === (mode === 'success') ? 'ok' : 'bad'}`,
    );
    assert(result?.success === (mode === 'success'), `${mode}: returns expected success flag`);
    if (mode !== 'success') assert(typeof result?.error === 'string', `${mode}: returns error string`);
    assert(!all.includes(EMAIL) && !all.includes('victim.person') && !all.includes(RAW) && !all.includes(NAME), `${mode}: logs contain no email, name or raw token`);
    if (mode !== 'success') assert(lines.length === 1, `${mode}: exactly one concise error log`);
  }
}

main()
  .catch((e) => { console.error(e); failed++; })
  .finally(() => {
    console.log(`\n  ${passed}/${passed + failed} passed, ${failed} failed`);
    process.exit(failed > 0 ? 1 : 0);
  });
