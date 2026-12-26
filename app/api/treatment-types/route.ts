import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { treatmentTypes } from '@/lib/db/schema';
import { eq, and, sql } from 'drizzle-orm';
import { getSession } from '@/lib/auth';
import { requireRole } from '@/lib/api/auth-guard';
import { validate } from '@/lib/api/validators/common';
import { createTreatmentSchema } from '@/lib/api/validators/treatments';
import { conflict, serverError } from '@/lib/api/errors';
import { treatmentNameExists } from '@/lib/api/treatment-names';
import { getClinicProfessional, clinicProfessionalMissing } from '@/lib/clinic/professional';
import { isTreatmentNameUniqueViolation } from '@/lib/treatments/unique-name-error';
import { randomUUID } from 'crypto';

// ─── GET /api/treatment-types ─────────────────────────────────────────────────
// Patients: active treatments of the clinic professional (professionalId ignored).
// Professionals: own treatments, or those of the optional professionalId.
export async function GET(request: Request) {
  try {
    const session = await getSession();
    const auth = requireRole(session, 'professional', 'patient');
    if (!('user' in auth)) return auth;
    const { user } = auth;

    const { searchParams } = new URL(request.url);
    const professionalId = searchParams.get('professionalId');

    // ── Resolve professional filter ──────────────────────────────────────────
    let targetProfessionalId: string;

    if (user.role === 'patient') {
      // Patients never choose the professional: ignore any professionalId.
      const clinicProfessional = await getClinicProfessional(db);
      if (!clinicProfessional) return clinicProfessionalMissing();
      targetProfessionalId = clinicProfessional.id;
    } else {
      targetProfessionalId = professionalId || user.id;
    }

    const conditions = [eq(treatmentTypes.professionalId, targetProfessionalId)];

    // Patients only see active treatments
    if (user.role === 'patient') {
      conditions.push(eq(treatmentTypes.isActive, true));
    }

    const rows = await db
      .select()
      .from(treatmentTypes)
      .where(and(...conditions));

    return NextResponse.json({ treatmentTypes: rows });
  } catch (error) {
    console.error('[treatment-types] GET error:', error);
    return serverError(error);
  }
}

// ─── POST /api/treatment-types ────────────────────────────────────────────────
// Professional only: create a new treatment type
export async function POST(request: Request) {
  try {
    const session = await getSession();
    const auth = requireRole(session, 'professional');
    if (!('user' in auth)) return auth;
    const { user } = auth;

    const body = await request.json();
    const parsed = validate(createTreatmentSchema, body);
    if ('response' in parsed) return parsed.response;

    const data = parsed.data;

    // ── Assign default sortOrder when not provided ───────────────────────────
    if (data.sortOrder === undefined) {
      const [maxResult] = await db
        .select({ maxOrder: sql<number>`MAX(${treatmentTypes.sortOrder})` })
        .from(treatmentTypes)
        .where(eq(treatmentTypes.professionalId, user.id));

      data.sortOrder = (maxResult?.maxOrder ?? -1) + 1;
    }

    // ── Enforce unique (professionalId, name) ────────────────────────────────
    const existing = await treatmentNameExists(user.id, data.name);

    if (existing) {
      return conflict('Ya existe un tratamiento con este nombre');
    }

    const id = randomUUID();
    const [treatmentType] = await db
      .insert(treatmentTypes)
      .values({
        id,
        professionalId: user.id,
        name: data.name,
        duration: data.duration,
        description: data.description ?? null,
        price: data.price ?? null,
        isActive: data.isActive,
        category: data.category ?? null,
        sortOrder: data.sortOrder ?? null,
      })
      .returning();

    return NextResponse.json({ treatmentType }, { status: 201 });
  } catch (error) {
    // Lost a race past the pre-check (unique_prof_name).
    if (isTreatmentNameUniqueViolation(error)) {
      return conflict('Ya existe un tratamiento con este nombre');
    }
    console.error('[treatment-types] POST error:', error);
    return serverError(error);
  }
}
