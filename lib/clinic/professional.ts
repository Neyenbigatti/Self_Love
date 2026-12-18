import { NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import type { db as Db } from '@/lib/db';
import { users } from '@/lib/db/schema';

export interface ClinicProfessional {
  id: string;
  name: string;
  title: string | null;
}

/**
 * The clinic has exactly one professional. Returns the user with
 * role='professional'. If (by data error) there is more than one, the choice is
 * deterministic: the oldest by created_at, ties broken by id.
 * Returns null when none exists.
 */
export async function getClinicProfessional(db: typeof Db): Promise<ClinicProfessional | null> {
  const [row] = await db
    .select({ id: users.id, name: users.name, title: users.title })
    .from(users)
    .where(eq(users.role, 'professional'))
    .orderBy(asc(users.createdAt), asc(users.id))
    .limit(1);
  return row ?? null;
}

/** 503 returned when the clinic has no professional configured. */
export function clinicProfessionalMissing() {
  return NextResponse.json(
    { error: 'La clínica no tiene un profesional configurado. Intentá de nuevo más tarde.' },
    { status: 503 },
  );
}
