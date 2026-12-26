export const ACTIVE_APPOINTMENTS_MESSAGE = 'No se puede eliminar: tiene turnos activos';

// Same statuses the server uses to block deletion (DELETE /api/treatment-types/[id]).
export const ACTIVE_APPOINTMENT_STATUSES = ['pending', 'confirmed'] as const;
const ACTIVE_STATUSES = new Set<string>(ACTIVE_APPOINTMENT_STATUSES);

/** Counts pending/confirmed appointments of one treatment (completed/cancelled never block). */
export function countActiveAppointments(
  appointments: { treatmentTypeId: string; status: string }[],
  treatmentId: string,
): number {
  return appointments.filter(
    (a) => a.treatmentTypeId === treatmentId && ACTIVE_STATUSES.has(a.status),
  ).length;
}

/** "N turno(s) activo(s) asociado(s)"; null when none (dialog shows the zero branch). */
export function activeAppointmentsLabel(activeCount: number): string | null {
  if (activeCount <= 0) return null;
  const p = activeCount === 1 ? '' : 's';
  return `${activeCount} turno${p} activo${p} asociado${p}`;
}

/** True when an error message is the server's "active appointments" 409. */
export function isActiveAppointmentsError(message: string): boolean {
  return message.includes('turnos activos');
}
