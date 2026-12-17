import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { settings } from '@/lib/db/schema';
import { eq, sql } from 'drizzle-orm';
import { getSession } from '@/lib/auth';
import { requireRole } from '@/lib/api/auth-guard';
import { validate } from '@/lib/api/validators/common';
import { updateDepositSchema } from '@/lib/api/validators/settings';
import { badRequest, serverError } from '@/lib/api/errors';
import { DEFAULT_DEPOSIT_AMOUNT } from '@/lib/payment/config';

const DEPOSIT_KEY = 'deposit_amount';

async function readAmount(): Promise<number> {
  const [row] = await db.select().from(settings).where(eq(settings.key, DEPOSIT_KEY)).limit(1);
  const parsed = row ? Number(row.value) : NaN;
  return Number.isInteger(parsed) && parsed > 0 ? parsed : DEFAULT_DEPOSIT_AMOUNT;
}

// ─── GET /api/settings/deposit ────────────────────────────────────────────────
// Both roles: current deposit (seña) amount in ARS
export async function GET() {
  try {
    const session = await getSession();
    const auth = requireRole(session, 'professional', 'patient');
    if (!('user' in auth)) return auth;

    return NextResponse.json({ amount: await readAmount() });
  } catch (error) {
    console.error('[settings/deposit] GET error:', error);
    return serverError(error);
  }
}

// ─── PUT /api/settings/deposit ────────────────────────────────────────────────
// Professional only: update the deposit amount
export async function PUT(request: Request) {
  try {
    const session = await getSession();
    const auth = requireRole(session, 'professional');
    if (!('user' in auth)) return auth;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return badRequest('JSON inválido');
    }

    const parsed = validate(updateDepositSchema, body);
    if ('response' in parsed) return parsed.response;
    const { amount } = parsed.data;

    await db
      .insert(settings)
      .values({ key: DEPOSIT_KEY, value: String(amount) })
      .onConflictDoUpdate({
        target: settings.key,
        set: { value: String(amount), updatedAt: sql`(datetime('now'))` },
      });

    return NextResponse.json({ amount });
  } catch (error) {
    console.error('[settings/deposit] PUT error:', error);
    return serverError(error);
  }
}
