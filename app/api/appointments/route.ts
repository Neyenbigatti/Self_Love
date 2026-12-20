import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { serverError } from '@/lib/api/errors';
import { createAppointment, listAppointments } from './core';

// ─── GET /api/appointments ───────────────────────────────────────────────────
// Role-scoped list with optional filters: startDate, endDate, status.
// The patient's phone is returned only to the professional (see core.ts).
export async function GET(request: Request) {
  try {
    const session = await getSession();
    return await listAppointments(session, new URL(request.url).searchParams, db);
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
