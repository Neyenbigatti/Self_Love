/**
 * Run with: npx tsx lib/validation/phone.test.ts
 */
import { normalizePhone, PHONE_REQUIRED_MESSAGE, PHONE_INVALID_MESSAGE } from './phone'

let failed = 0
function eq(actual: unknown, expected: unknown, label: string) {
  if (actual === expected) console.log(`  ✅ ${label}`)
  else { console.log(`  ❌ ${label} (got ${JSON.stringify(actual)})`); failed++ }
}

eq(normalizePhone('+54 9 11 1234-5678'), '+5491112345678', 'AR mobile normalized')
eq(normalizePhone('+1 (415) 555-2671'), '+14155552671', 'US with parentheses')
eq(normalizePhone('+34 612 34 56 78'), '+34612345678', 'ES valid')
eq(normalizePhone('+54.9.11.1234.5678'), '+5491112345678', 'dots as separators')
eq(normalizePhone('  +54 9 11 1234-5678  '), '+5491112345678', 'trimmed')
eq(normalizePhone(''), null, 'empty')
eq(normalizePhone('   '), null, 'blank')
eq(normalizePhone('1112345678'), null, 'no plus')
eq(normalizePhone('+0 123456789'), null, 'leading zero country code')
eq(normalizePhone('+12345'), null, 'too short')
eq(normalizePhone('+1234567890123456'), null, '16 digits')
eq(normalizePhone('+123456789012345'), '+123456789012345', '15 digits ok')
eq(normalizePhone('+54 abc'), null, 'letters')
eq(normalizePhone('+54 9 11 1234-5678 x'), null, 'trailing letter')
eq(PHONE_REQUIRED_MESSAGE, 'El teléfono es obligatorio', 'required message')
eq(PHONE_INVALID_MESSAGE, 'Ingresá un teléfono válido con código de país (ej. +54 9 11 1234-5678)', 'invalid message')

if (failed) { console.log(`${failed} failed`); process.exit(1) }
console.log('all passed')
