/** Run: npx tsx lib/treatments/delete-block.test.ts */
import { countActiveAppointments, isActiveAppointmentsError } from './delete-block';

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
eq(isActiveAppointmentsError('No se puede eliminar el tratamiento: tiene turnos activos asociados'), true, 'server 409 message');
eq(isActiveAppointmentsError('Algo salió mal'), false, 'other message');
if (failed) { console.error(`${failed} failed`); process.exit(1); }

// ── Active-count label (S2/S3) ──
import { deleteBlockMessage, ACTIVE_APPOINTMENT_STATUSES } from './delete-block';
eq(deleteBlockMessage(0), null, 'block: 0 active, no server error -> null (not blocked)');
eq(deleteBlockMessage(1), 'No se puede eliminar: tiene 1 turno activo', 'block: singular');
eq(deleteBlockMessage(2), 'No se puede eliminar: tiene 2 turnos activos', 'block: plural');
const serverMsg = 'No se puede eliminar el tratamiento: tiene turnos activos asociados';
eq(deleteBlockMessage(0, serverMsg), serverMsg, 'block: server 409 message kept as-is');
eq(deleteBlockMessage(2, serverMsg), 'No se puede eliminar: tiene 2 turnos activos', 'block: known count wins over server message');
const onlyDone = [
  { treatmentTypeId: 'c', status: 'completed' },
  { treatmentTypeId: 'c', status: 'cancelled' },
];
eq(deleteBlockMessage(countActiveAppointments(onlyDone, 'c')), null, 'block: only completed/cancelled -> not blocked');
eq(ACTIVE_APPOINTMENT_STATUSES.join(','), 'pending,confirmed', 'shared statuses constant');
if (failed) process.exit(1);
