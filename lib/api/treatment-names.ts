import { db } from '@/lib/db';
import { treatmentTypes } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

/** Normalizes a treatment name for uniqueness comparison (case/whitespace-insensitive). */
export function normalizeTreatmentName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es');
}

/**
 * True when the professional already has another treatment type whose name
 * matches `name` ignoring case. Compared in JS because SQLite lower() is ASCII-only
 * (it would miss accented/ñ names).
 */
export async function treatmentNameExists(
  professionalId: string,
  name: string,
  excludeId?: string,
): Promise<boolean> {
  const rows = await db
    .select({ id: treatmentTypes.id, name: treatmentTypes.name })
    .from(treatmentTypes)
    .where(eq(treatmentTypes.professionalId, professionalId));

  const target = normalizeTreatmentName(name);
  return rows.some((r) => r.id !== excludeId && normalizeTreatmentName(r.name) === target);
}
