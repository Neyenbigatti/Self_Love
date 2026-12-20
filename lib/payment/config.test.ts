export {};
/** Run with: npx tsx lib/payment/config.test.ts */
import { buildReceiptMessage, buildWhatsAppUrl, formatARS, DEFAULT_DEPOSIT_AMOUNT, DEFAULT_PAYMENT_ACCOUNTS, DEFAULT_WHATSAPP_NUMBER } from './config';

let failed = 0;
function eq(actual: unknown, expected: unknown, label: string) {
  if (actual === expected) console.log(`  ✅ ${label}`);
  else { failed++; console.log(`  ❌ ${label}\n     expected: ${String(expected)}\n     actual:   ${String(actual)}`); }
}

eq(formatARS(17000), '$17.000', 'formatARS 17000');
eq(formatARS(500), '$500', 'formatARS 500');
eq(formatARS(1234567), '$1.234.567', 'formatARS 1234567');
eq(DEFAULT_DEPOSIT_AMOUNT, 17000, 'default amount');

const msg = buildReceiptMessage({ patientName: 'Ana Pérez', date: '22/12', time: '10:00', treatment: 'Limpieza facial' });
eq(msg, 'Hola, soy Ana Pérez. Te envío el comprobante de la seña del turno del 22/12 a las 10:00 (Limpieza facial).', 'message');
eq(
  buildWhatsAppUrl(msg),
  'https://wa.me/5492473560625?text=Hola%2C%20soy%20Ana%20P%C3%A9rez.%20Te%20env%C3%ADo%20el%20comprobante%20de%20la%20se%C3%B1a%20del%20turno%20del%2022%2F12%20a%20las%2010%3A00%20(Limpieza%20facial).',
  'wa.me url exact encoding',
);
eq(buildWhatsAppUrl('Hola', '5491155550000'), 'https://wa.me/5491155550000?text=Hola', 'wa.me url custom number');
eq(buildWhatsAppUrl('', '5491155550000'), 'https://wa.me/5491155550000', 'wa.me url without message has no text param');
eq(buildWhatsAppUrl('Hola Ana!', '5491155550000'), 'https://wa.me/5491155550000?text=Hola%20Ana!', 'wa.me url greeting');
eq(DEFAULT_PAYMENT_ACCOUNTS.length, 2, 'two default accounts');
eq(DEFAULT_PAYMENT_ACCOUNTS[0].alias, 'lu.tec.cosmetologa', 'default MP alias');
eq(DEFAULT_PAYMENT_ACCOUNTS[1].cbu, '0140318103654458996487', 'default Provincia cbu');
eq(DEFAULT_WHATSAPP_NUMBER, '5492473560625', 'default whatsapp');

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
