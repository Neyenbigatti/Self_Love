/**
 * True when `err` (or anything in its `cause` chain) is the SQLite UNIQUE
 * violation of treatment_types (professional_id, name) — index unique_prof_name.
 * libsql reports it as "UNIQUE constraint failed: treatment_types.professional_id,
 * treatment_types.name" (code SQLITE_CONSTRAINT*); drizzle may wrap it in a
 * "Failed query" error with the driver error as `cause`.
 * Other constraint failures (PK, NOT NULL, other tables) are NOT matched.
 */
export function isTreatmentNameUniqueViolation(err: unknown): boolean {
  const seen = new Set<unknown>();
  let cur: unknown = err;
  while (cur && typeof cur === 'object' && !seen.has(cur)) {
    seen.add(cur);
    const message = (cur as { message?: unknown }).message;
    if (typeof message === 'string' && message.includes('UNIQUE constraint failed')) {
      if (
        message.includes('unique_prof_name') ||
        (message.includes('treatment_types.professional_id') && message.includes('treatment_types.name'))
      ) {
        return true;
      }
    }
    cur = (cur as { cause?: unknown }).cause;
  }
  return false;
}
