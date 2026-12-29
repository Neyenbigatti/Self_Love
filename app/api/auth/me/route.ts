import { NextResponse } from 'next/server';
import { INTERNAL_SERVER_ERROR_MESSAGE } from '@/lib/api/errors';
import { db } from '@/lib/db';
import { getSession, isEmailVerified } from '@/lib/auth';
import { getClinicProfessional } from '@/lib/clinic/professional';

export async function GET() {
  try {
    const user = await getSession();

    let emailVerified = false;
    let professional: { name: string; title: string | null } | null = null;

    if (user) {
      // Check email verification status (source of truth: users.emailVerified)
      emailVerified = await isEmailVerified(user.id);

      // Patients see the clinic professional's display info (static, never a choice)
      if (user.role === 'patient') {
        const clinicPro = await getClinicProfessional(db);
        if (clinicPro) professional = { name: clinicPro.name, title: clinicPro.title };
      }
    }

    return NextResponse.json({
      user: user ?? null,
      emailVerified,
      professional,
    });
  } catch (error) {
    console.error('Session restore error:', error);
    // Unexpected failure (e.g. DB): NOT "logged out". The client keeps its session on 5xx.
    return NextResponse.json({ error: INTERNAL_SERVER_ERROR_MESSAGE }, { status: 500 });
  }
}
