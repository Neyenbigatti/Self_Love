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

// ── Active-count label (S2/S3) ──
import { activeAppointmentsLabel, ACTIVE_APPOINTMENT_STATUSES } from './delete-block';
eq(activeAppointmentsLabel(0), null, 'label: 0 active -> null (zero branch)');
eq(activeAppointmentsLabel(1), '1 turno activo asociado', 'label: singular');
eq(activeAppointmentsLabel(2), '2 turnos activos asociados', 'label: plural');
const onlyDone = [
  { treatmentTypeId: 'c', status: 'completed' },
  { treatmentTypeId: 'c', status: 'cancelled' },
];
eq(activeAppointmentsLabel(countActiveAppointments(onlyDone, 'c')), null, 'label: only completed/cancelled -> zero branch');
eq(ACTIVE_APPOINTMENT_STATUSES.join(','), 'pending,confirmed', 'shared statuses constant');
if (failed) process.exit(1);
