import { NextResponse } from 'next/server';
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
    return NextResponse.json({ user: null, emailVerified: false, professional: null });
  }
}
