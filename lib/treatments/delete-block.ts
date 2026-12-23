export const ACTIVE_APPOINTMENTS_MESSAGE = 'No se puede eliminar: tiene turnos activos';

// Same statuses the server uses to block deletion (DELETE /api/treatment-types/[id]).
const ACTIVE_STATUSES = new Set(['pending', 'confirmed']);

/** Counts pending/confirmed appointments of one treatment (completed/cancelled never block). */
export function countActiveAppointments(
  appointments: { treatmentTypeId: string; status: string }[],
  treatmentId: string,
): number {
  return appointments.filter(
    (a) => a.treatmentTypeId === treatmentId && ACTIVE_STATUSES.has(a.status),
  ).length;
}

/** True when an error message is the server's "active appointments" 409. */
export function isActiveAppointmentsError(message: string): boolean {
  return message.includes('turnos activos');
}
