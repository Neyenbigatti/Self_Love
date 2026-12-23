/** Run: npx tsx lib/treatments/form-error.test.ts */
import { treatmentFormErrorMessage, TREATMENT_SAVE_FALLBACK } from './form-error';

let failed = 0;
function eq(actual: unknown, expected: unknown, label: string) {
  if (actual !== expected) {
    failed++;
    console.error(`FAIL ${label}: got ${JSON.stringify(actual)}`);
  } else console.log(`ok   ${label}`);
}

const G = TREATMENT_SAVE_FALLBACK;
eq(G, 'No se pudo guardar el tratamiento. Intentá de nuevo.', 'fallback text');
eq(treatmentFormErrorMessage(409, { error: 'Ya existe un tratamiento con este nombre' }), 'Ya existe un tratamiento con este nombre', '409 shows server message');
eq(treatmentFormErrorMessage(404, { error: 'Tipo de tratamiento no encontrado' }), 'Tipo de tratamiento no encontrado', '404 shows server message');
eq(treatmentFormErrorMessage(403, { error: 'Acceso denegado' }), 'Acceso denegado', '403 shows server message');
eq(treatmentFormErrorMessage(409, {}), 'Ya existe un tratamiento con este nombre', '409 without message');
eq(treatmentFormErrorMessage(409, { error: '  ' }), 'Ya existe un tratamiento con este nombre', '409 blank message');
eq(treatmentFormErrorMessage(400, { error: 'Expected number, received string' }), G, '400 (zod English) → fallback');
eq(treatmentFormErrorMessage(500, { error: 'SQLITE_ERROR: boom' }), G, '500 leaks nothing');
eq(treatmentFormErrorMessage(503, { error: 'x' }), G, '503 → fallback');
eq(treatmentFormErrorMessage(404, {}), G, '404 no message → fallback');
eq(treatmentFormErrorMessage(403, { error: 5 }), G, 'non-string message → fallback');
eq(treatmentFormErrorMessage(500, null), G, 'null body → fallback');
if (failed) { console.error(`${failed} failed`); process.exit(1); }
