/** Run: npx tsx lib/treatments/delete-block.test.ts */
import { countActiveAppointments, isActiveAppointmentsError, ACTIVE_APPOINTMENTS_MESSAGE } from './delete-block';

let failed = 0;
function eq(actual: unknown, expected: unknown, label: string) {
  if (actual !== expected) {
    failed++;
    console.error(`FAIL ${label}: got ${JSON.stringify(actual)}`);
  } else console.log(`ok   ${label}`);
}

const list = [
  { treatmentTypeId: 'a', status: 'pending' },
  { treatmentTypeId: 'a', status: 'confirmed' },
  { treatmentTypeId: 'a', status: 'completed' },
  { treatmentTypeId: 'a', status: 'cancelled' },
  { treatmentTypeId: 'b', status: 'pending' },
];
eq(countActiveAppointments(list, 'a'), 2, 'only pending/confirmed of that treatment');
eq(countActiveAppointments(list, 'b'), 1, 'other treatment');
eq(countActiveAppointments(list, 'zzz'), 0, 'none');
eq(countActiveAppointments(list.filter((x) => x.status !== 'pending' && x.status !== 'confirmed'), 'a'), 0, 'only completed/cancelled → not blocked');
eq(ACTIVE_APPOINTMENTS_MESSAGE, 'No se puede eliminar: tiene turnos activos', 'message');
eq(isActiveAppointmentsError('No se puede eliminar el tratamiento: tiene turnos activos asociados'), true, 'server 409 message');
eq(isActiveAppointmentsError('Algo salió mal'), false, 'other message');
if (failed) { console.error(`${failed} failed`); process.exit(1); }
