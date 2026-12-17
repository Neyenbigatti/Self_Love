/**
 * Unit tests for pure helpers in lib/availability/dates.ts.
 * Run with: npx tsx lib/availability/dates.test.ts
 */
export {}; // module scope (avoids global name clashes under tsc)

let passed = 0;
let failed = 0;
function assert(c: boolean, label: string) {
  if (c) { console.log(`  ✅ ${label}`); passed++; }
  else { console.log(`  ❌ ${label}`); failed++; }
}

async function main() {
  const { hasDatesOverlaps } = await import('./dates');
  const R = (s: string, e: string) => ({ startTime: s, endTime: e, type: 'regular' as const });
  assert(hasDatesOverlaps([R('09:00', '12:00'), R('11:00', '13:00')]), 'overlap detected');
  assert(!hasDatesOverlaps([R('09:00', '12:00'), R('12:00', '13:00')]), 'adjacent ok');
  assert(!hasDatesOverlaps([]), 'empty ok');
}

main()
  .catch((e) => { console.error(e); failed++; })
  .finally(() => {
    console.log(`\n  ${passed}/${passed + failed} passed, ${failed} failed`);
    process.exit(failed > 0 ? 1 : 0);
  });
