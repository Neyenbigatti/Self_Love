/** Run: npx tsx lib/treatments/duration.test.ts */
import { durationError, MIN_DURATION_MINUTES, DURATION_MIN_MESSAGE } from './duration';

let failed = 0;
function eq(actual: unknown, expected: unknown, label: string) {
  if (actual !== expected) {
    failed++;
    console.error(`FAIL ${label}: got ${JSON.stringify(actual)}`);
  } else console.log(`ok   ${label}`);
}

eq(MIN_DURATION_MINUTES, 5, 'minimum is 5');
eq(DURATION_MIN_MESSAGE, 'La duración mínima es de 5 minutos', 'min message text');
eq(durationError('-24'), 'La duración mínima es de 5 minutos', 'negative → min message');
eq(durationError('4'), 'La duración mínima es de 5 minutos', 'below min');
eq(durationError('0'), 'La duración mínima es de 5 minutos', 'zero');
eq(durationError('5'), null, 'exactly min is valid');
eq(durationError('30'), null, 'normal value valid');
eq(durationError('12'), null, 'non-multiple of step still valid (server accepts)');
eq(durationError(''), 'La duración debe ser un número positivo', 'empty');
eq(durationError('abc'), 'La duración debe ser un número positivo', 'NaN');
eq(durationError('7.5'), 'La duración debe ser un número entero de minutos', 'decimal');
if (failed) { console.error(`${failed} failed`); process.exit(1); }
