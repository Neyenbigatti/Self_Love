import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { appointments, users } from '@/lib/db/schema';
import { eq, and, lte, gte } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { getSession } from '@/lib/auth';
import { requireRole } from '@/lib/api/auth-guard';
import { validate } from '@/lib/api/validators/common';
import { queryAppointmentsSchema } from '@/lib/api/validators/appointments';
import { serverError } from '@/lib/api/errors';
import { createAppointment } from './core';

// ─── GET /api/appointments ───────────────────────────────────────────────────
// Role-scoped list with optional filters: startDate, endDate, professionalId, status
export async function GET(request: Request) {
  try {
    const session = await getSession();
    const auth = requireRole(session, 'professional', 'patient');
    if (!('user' in auth)) return auth;
    const { user } = auth;

    // ── Parse query params ──────────────────────────────────────────────────
    const { searchParams } = new URL(request.url);
    const rawQuery = Object.fromEntries(searchParams.entries());

    const parsed = validate(queryAppointmentsSchema, rawQuery);
    if ('response' in parsed) return parsed.response;

    const { startDate, endDate, professionalId, status } = parsed.data;

    // ── Build filters ───────────────────────────────────────────────────────
    const filters: ReturnType<typeof and>[] = [];

    if (user.role === 'professional') {
      filters.push(eq(appointments.professionalId, user.id));
    } else {
      filters.push(eq(appointments.patientId, user.id));
    }

    if (startDate) {
      filters.push(gte(appointments.date, startDate));
    }
    if (endDate) {
      filters.push(lte(appointments.date, endDate));
    }
    // Ignore professionalId query param for professionals — scoped to session already
    if (status) {
      filters.push(eq(appointments.status, status as typeof appointments.status.enumValues[number]));
    }

    const professionalUser = alias(users, 'professional');

    // ── Query with patient + professional joins ─────────────────────────────
    const rows = await db
      .select({
        id: appointments.id,
        patientId: appointments.patientId,
        professionalId: appointments.professionalId,
        treatmentType: appointments.treatmentType,
        treatmentTypeId: appointments.treatmentTypeId,
        date: appointments.date,
        startTime: appointments.startTime,
        endTime: appointments.endTime,
        status: appointments.status,
        notes: appointments.notes,
        createdAt: appointments.createdAt,
        patientName: users.name,
        patientAvatar: users.avatar,
        professionalName: professionalUser.name,
      })
      .from(appointments)
      .leftJoin(users, eq(appointments.patientId, users.id))
      .leftJoin(professionalUser, eq(appointments.professionalId, professionalUser.id))
      .where(and(...filters))
      .orderBy(appointments.date, appointments.startTime);

    return NextResponse.json({ appointments: rows });
  } catch (error) {
    console.error('[appointments] GET error:', error);
    return serverError(error);
  }
}

// ─── POST /api/appointments ──────────────────────────────────────────────────
// Create appointment with overlap prevention; status depends on role
export async function POST(request: Request) {
  try {
    const session = await getSession();
    const body = await request.json();
    return await createAppointment(session, body, db);
  } catch (error) {
    console.error('[appointments] POST error:', error);
    return serverError(error);
  }
}
