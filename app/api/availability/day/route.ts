import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { replaceDay } from '@/lib/availability/day';
import { badRequest, serverError } from '@/lib/api/errors';

// ─── PUT /api/availability/day ───────────────────────────────────────────────
// Professional-only: atomically replace all weekly intervals of one day
export async function PUT(request: Request) {
  try {
    const session = await getSession();
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return badRequest('Cuerpo de solicitud inválido');
    }
    return await replaceDay(session, body, db);
  } catch (error) {
    return serverError(error);
  }
}
