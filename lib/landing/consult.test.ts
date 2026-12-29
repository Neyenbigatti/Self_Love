/** Run: npx tsx lib/landing/consult.test.ts */
import { hasPrice, consultMessage, consultUrl, consultAriaLabel } from './consult';
import { buildWhatsAppUrl, CLINIC_WHATSAPP_NUMBER } from '@/lib/payment/config';

let failed = 0;
function eq(actual: unknown, expected: unknown, label: string) {
  if (actual !== expected) {
    failed++;
    console.error(`FAIL ${label}: got ${JSON.stringify(actual)}`);
  } else console.log(`ok   ${label}`);
}

eq(hasPrice(null), false, 'null → consult');
eq(hasPrice(undefined), false, 'undefined → consult');
eq(hasPrice(0), false, '0 → consult');
eq(hasPrice(-5), false, 'negative → consult');
eq(hasPrice(1000), true, 'positive has price');
eq(consultMessage('Limpieza facial'), 'Hola Lu, quería consultar el precio de Limpieza facial.', 'message');
eq(consultUrl('Peeling & más'), buildWhatsAppUrl('Hola Lu, quería consultar el precio de Peeling & más.', CLINIC_WHATSAPP_NUMBER), 'url uses clinic number helper');
eq(consultUrl('Peeling & más').startsWith(`https://wa.me/${CLINIC_WHATSAPP_NUMBER}?text=`), true, 'url prefix');
eq(consultUrl('Peeling & más').includes('%26'), true, 'ampersand encoded');
eq(consultAriaLabel('Prueba'), 'Consultar precio de Prueba por WhatsApp (se abre en una pestaña nueva)', 'aria label names treatment');
if (failed) { console.error(`${failed} failed`); process.exit(1); }
