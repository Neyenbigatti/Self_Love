/** Run: npx tsx lib/treatments/unique-name-error.test.ts */
import { isTreatmentNameUniqueViolation } from './unique-name-error';

let failed = 0;
function eq(actual: unknown, expected: unknown, label: string) {
  if (actual !== expected) {
    failed++;
    console.error(`FAIL ${label}: got ${JSON.stringify(actual)}`);
  } else console.log(`ok   ${label}`);
}

const MSG = 'UNIQUE constraint failed: treatment_types.professional_id, treatment_types.name';
const libsql = (message: string, code = 'SQLITE_CONSTRAINT') =>
  Object.assign(new Error(message), { code, rawCode: 2067 });

eq(isTreatmentNameUniqueViolation(libsql(MSG)), true, 'libsql message');
eq(isTreatmentNameUniqueViolation(libsql(`SQLITE_CONSTRAINT: SQLite error: ${MSG}`)), true, 'prefixed message');
eq(isTreatmentNameUniqueViolation(new Error('Failed query', { cause: libsql(MSG) })), true, 'drizzle-wrapped cause');
eq(isTreatmentNameUniqueViolation(new Error('x', { cause: new Error('y', { cause: libsql(MSG) }) })), true, 'nested cause');
eq(isTreatmentNameUniqueViolation(libsql('UNIQUE constraint failed: unique_prof_name')), true, 'index name');
eq(isTreatmentNameUniqueViolation(libsql('UNIQUE constraint failed: treatment_types.id')), false, 'PK violation is not it');
eq(isTreatmentNameUniqueViolation(libsql('UNIQUE constraint failed: users.email')), false, 'other table unique');
eq(isTreatmentNameUniqueViolation(libsql('NOT NULL constraint failed: treatment_types.name')), false, 'not null');
eq(isTreatmentNameUniqueViolation(new Error('boom')), false, 'generic error');
eq(isTreatmentNameUniqueViolation(null), false, 'null');
eq(isTreatmentNameUniqueViolation('UNIQUE constraint failed'), false, 'string');
const loop: any = new Error('loop'); loop.cause = loop;
eq(isTreatmentNameUniqueViolation(loop), false, 'cyclic cause terminates');
if (failed) { console.error(`${failed} failed`); process.exit(1); }
