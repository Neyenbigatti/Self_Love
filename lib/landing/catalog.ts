import { and, asc, eq } from 'drizzle-orm';
import type { db as Db } from '@/lib/db';
import { treatmentTypes } from '@/lib/db/schema';
import { getClinicProfessional } from '@/lib/clinic/professional';

/** Only these fields ever leave the server for the public landing. */
export interface PublicTreatment {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  /** cents, or null when the price is not set / zero ("Consultar") */
  priceCents: number | null;
}

/** Active treatments of the clinic's professional, in display order. */
export async function getPublicTreatments(db: typeof Db): Promise<PublicTreatment[]> {
  const pro = await getClinicProfessional(db);
  if (!pro) return [];
  const rows = await db
    .select({
      id: treatmentTypes.id,
      name: treatmentTypes.name,
      description: treatmentTypes.description,
      duration: treatmentTypes.duration,
      price: treatmentTypes.price,
    })
    .from(treatmentTypes)
    .where(and(eq(treatmentTypes.professionalId, pro.id), eq(treatmentTypes.isActive, true)))
    .orderBy(asc(treatmentTypes.sortOrder), asc(treatmentTypes.name));
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description?.trim() ? r.description : null,
    durationMinutes: r.duration,
    priceCents: r.price && r.price > 0 ? r.price : null,
  }));
}
