import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { getSession, isEmailVerified } from '@/lib/auth';

export async function GET() {
  try {
    const user = await getSession();

    let emailVerified = false;
    let professionals = null;

    if (user) {
      // Check email verification status (source of truth: users.emailVerified)
      emailVerified = await isEmailVerified(user.id);

      // For patients, include a list of professionals they can book with
      if (user.role === 'patient') {
        const rows = await db
          .select({
            id: users.id,
            name: users.name,
            title: users.title,
            clinicName: users.clinicName,
            avatar: users.avatar,
          })
          .from(users)
          .where(eq(users.role, 'professional'));
        professionals = rows;
      }
    }

    return NextResponse.json({
      user: user ?? null,
      emailVerified,
      professionals,
    });
  } catch (error) {
    console.error('Session restore error:', error);
    return NextResponse.json({ user: null, emailVerified: false, professionals: null });
  }
}
