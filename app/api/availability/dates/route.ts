import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { replaceDates } from '@/lib/availability/dates';
import { badRequest, serverError } from '@/lib/api/errors';

// ─── PUT /api/availability/dates ─────────────────────────────────────────────
// Professional-only: atomically replace the specificDate exceptions of N dates
export async function PUT(request: Request) {
  try {
    const session = await getSession();
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return badRequest('Cuerpo de solicitud inválido');
    }
    return await replaceDates(session, body, db);
  } catch (error) {
    return serverError(error);
  }
}
