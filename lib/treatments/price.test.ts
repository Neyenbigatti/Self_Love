/** Run: npx tsx lib/treatments/price.test.ts */
import { priceError, PRICE_NEGATIVE_MESSAGE } from './price';

let failed = 0;
function eq(actual: unknown, expected: unknown, label: string) {
  if (actual !== expected) {
    failed++;
    console.error(`FAIL ${label}: got ${JSON.stringify(actual)}`);
  } else console.log(`ok   ${label}`);
}

eq(PRICE_NEGATIVE_MESSAGE, 'El precio no puede ser negativo', 'message text');
eq(priceError('-1'), 'El precio no puede ser negativo', 'negative');
eq(priceError('-5000'), 'El precio no puede ser negativo', 'large negative');
eq(priceError('-0.5'), 'El precio no puede ser negativo', 'negative decimal');
eq(priceError('0'), null, 'zero valid');
eq(priceError(''), null, 'empty (optional) valid');
eq(priceError('5000'), null, 'positive valid');
if (failed) { console.error(`${failed} failed`); process.exit(1); }
