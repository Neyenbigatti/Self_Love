/** Run with: npx tsx lib/phone.test.ts */
import { normalizeArPhoneForWhatsApp } from './phone';

let failed = 0;
function eq(actual: unknown, expected: unknown, label: string) {
  if (actual === expected) console.log(`  ✅ ${label}`);
  else { failed++; console.log(`  ❌ ${label}\n     expected: ${String(expected)}\n     actual:   ${String(actual)}`); }
}
const n = normalizeArPhoneForWhatsApp;

// already international
eq(n('+54 9 11 5555-0000'), '5491155550000', '+54 9 11 mobile unchanged');
eq(n('5491155550000'), '5491155550000', 'digits already normalized');
eq(n('+54 11 5555-0000'), '5491155550000', '54 11 -> adds mobile 9');
eq(n('+54 2473 56-0625'), '5492473560625', '54 + 4-digit area -> adds 9');
eq(n('+54 0 11 5555 0000'), '5491155550000', 'trunk 0 after 54 removed');
eq(n('0054 9 11 5555 0000'), '5491155550000', '00 international prefix');
eq(n('+54 9 11 15 5555 0000'), '5491155550000', '15 after area inside international format');
// local
eq(n('11 5555-0000'), '5491155550000', 'local 10 digits');
eq(n('(011) 5555-0000'), '5491155550000', 'leading 0 trunk removed');
eq(n('011 15 5555-0000'), '5491155550000', '0 + area 11 + 15 removed');
eq(n('11 15 5555 0000'), '5491155550000', 'area 11 + 15');
eq(n('02473 15 560625'), '5492473560625', '4-digit area + 15');
eq(n('(0351) 15-412-3456'), '5493514123456', '3-digit area + 15');
eq(n('  2473560625 '), '5492473560625', 'whitespace and plain 10 digits');
// invalid / not confident
eq(n(null), null, 'null');
eq(n(undefined), null, 'undefined');
eq(n(''), null, 'empty');
eq(n('   '), null, 'blank');
eq(n('abc'), null, 'letters only');
eq(n('5555-0000'), null, '8 digits without area -> null');
eq(n('15 5555 0000'), null, 'area unknown (15 first) -> null');
eq(n('123'), null, 'too short');
eq(n('+1 555 555 5555'), null, 'non-AR international -> null');
eq(n('+34 612 345 678'), null, 'Spain -> null');
eq(n('+54 9 11 5555 0000 123'), null, 'too long -> null');

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
