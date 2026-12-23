/** Generic Spanish message shown when the server error is not a known/safe one. */
export const TREATMENT_SAVE_FALLBACK = 'No se pudo guardar el tratamiento. Intentá de nuevo.';

const DUPLICATE_NAME = 'Ya existe un tratamiento con este nombre';

// Statuses whose server messages are Spanish and written for end users.
// 400 is excluded (zod default messages are English); 5xx may carry internal details.
const USER_FACING_STATUSES = new Set([403, 404, 409]);

/** Picks the message the treatment form shows for a failed save response. */
export function treatmentFormErrorMessage(status: number, body: unknown): string {
  const raw = (body as { error?: unknown } | null)?.error;
  const serverMessage = typeof raw === 'string' && raw.trim() ? raw : null;
  if (!USER_FACING_STATUSES.has(status)) return TREATMENT_SAVE_FALLBACK;
  if (serverMessage) return serverMessage;
  return status === 409 ? DUPLICATE_NAME : TREATMENT_SAVE_FALLBACK;
}
