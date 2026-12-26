/** Run with: npx tsx lib/api/errors.test.ts */
import { serverError } from './errors';

let passed = 0;
let failed = 0;
function assert(c: boolean, label: string) {
  if (c) { console.log(`  ✅ ${label}`); passed++; }
  else { console.log(`  ❌ ${label}`); failed++; }
}

const GENERIC = 'Error interno del servidor';
const origError = console.error;

async function check(label: string, input: unknown) {
  const calls: unknown[][] = [];
  console.error = (...args: unknown[]) => { calls.push(args); };
  let res: Response;
  try { res = serverError(input); } finally { console.error = origError; }
  const text = await res.text();
  assert(res.status === 500, `${label}: status 500`);
  assert(text === JSON.stringify({ error: GENERIC }), `${label}: exact generic body (${text})`);
  assert(
    calls.length === 1 && calls[0][0] === '[api] Server error:' && calls[0][1] === input,
    `${label}: console.error called with original error`,
  );
}

async function main() {
  await check('Error', new Error('SQLITE_ERROR: no such table: users'));
  await check('string', 'raw string failure');
  await check('undefined', undefined);
  await check('object', { message: 'leak' });

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}
main();
