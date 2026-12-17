export {};
/** Run with: npx tsx lib/payment/receipt.test.ts */
import { buildAppointmentReceiptMessage, formatReceiptDate } from './receipt';

let failed = 0;
function eq(actual: unknown, expected: unknown, label: string) {
  if (actual === expected) console.log(`  ✅ ${label}`);
  else { failed++; console.log(`  ❌ ${label}\n     expected: ${String(expected)}\n     actual:   ${String(actual)}`); }
}

eq(formatReceiptDate(new Date(2025, 11, 22)), '22/12', 'date from Date');
eq(formatReceiptDate(new Date(2025, 0, 5)), '05/01', 'date zero padded');
eq(formatReceiptDate('2025-12-22'), '22/12', 'date from yyyy-MM-dd');
eq(
  buildAppointmentReceiptMessage({ patientName: 'Ana Pérez', date: new Date(2025, 11, 22), startTime: '10:00', treatmentType: 'Limpieza facial' }),
  'Hola, soy Ana Pérez. Te envío el comprobante de la seña del turno del 22/12 a las 10:00 (Limpieza facial).',
  'appointment message',
);
eq(
  buildAppointmentReceiptMessage({ patientName: 'Ana Pérez', date: '2025-01-05', startTime: '09:30', treatmentType: 'Peeling' }),
  'Hola, soy Ana Pérez. Te envío el comprobante de la seña del turno del 05/01 a las 09:30 (Peeling).',
  'appointment message string date',
);

if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nAll passed');
