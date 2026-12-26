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

/**
 * Block message shown in the delete dialog. A known client count (> 0) wins and
 * is pluralised; otherwise a server 409 message is passed through untouched
 * (no invented count); null when nothing blocks deletion.
 */
export function deleteBlockMessage(activeCount: number, serverMessage?: string | null): string | null {
  if (activeCount > 0) {
    const p = activeCount === 1 ? '' : 's';
    return `No se puede eliminar: tiene ${activeCount} turno${p} activo${p}`;
  }
  return serverMessage ?? null;
}

/** True when an error message is the server's "active appointments" 409. */
export function isActiveAppointmentsError(message: string): boolean {
  return message.includes('turnos activos');
}
