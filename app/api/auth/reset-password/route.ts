import { NextResponse } from 'next/server';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { users, verificationTokens } from '@/lib/db/schema';
import { verifyTokenInDb } from '@/lib/auth/tokens';
import { hashPassword } from '@/lib/auth';
import { badRequest, INTERNAL_SERVER_ERROR_MESSAGE } from '@/lib/api/errors';

/**
 * libsql's local (file:) client opens a fresh connection per transaction with
 * no busy timeout, and a failed BEGIN poisons the shared connection. Serialize
 * the write transactions of this route within the process so concurrent
 * requests queue instead of failing with SQLITE_BUSY. Correctness does not
 * depend on this: the conditional UPDATE inside the transaction is what
 * guarantees a token is consumed at most once (remote Turso serializes
 * transactions server-side).
 */
let txQueue: Promise<unknown> = Promise.resolve();
function serialized<T>(fn: () => Promise<T>): Promise<T> {
  const run = txQueue.then(fn, fn);
  txQueue = run.catch(() => undefined);
  return run;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest('JSON inválido');
  }

  try {
    const { token, password } = (body ?? {}) as {
      token?: unknown;
      password?: unknown;
    };

    // ── Validate input (password first, same rules as register) ─────────
    if (typeof password !== 'string' || password.length < 6) {
      return NextResponse.json(
        { error: 'La contraseña debe tener al menos 6 caracteres' },
        { status: 400 },
      );
    }

    if (typeof token !== 'string' || token.length === 0) {
      return NextResponse.json({ error: 'Token es requerido' }, { status: 400 });
    }

    // ── Find token ──────────────────────────────────────────────────────
    const found = await verifyTokenInDb(token, 'password_reset');

    if (!found) {
      return NextResponse.json({ error: 'Token inválido' }, { status: 404 });
    }

    // ── Validate token state ────────────────────────────────────────────
    if (found.usedAt !== null) {
      return NextResponse.json({ error: 'Token ya utilizado' }, { status: 410 });
    }

    if (new Date(found.expiresAt) < new Date()) {
      return NextResponse.json(
        { error: 'Token expirado. Solicitá un nuevo enlace.' },
        { status: 410 },
      );
    }

    const passwordHash = hashPassword(password);

    // ── Consume token + update password atomically ──────────────────────
    const consumed = await serialized(() => db.transaction(async (tx) => {
      const rows = await tx
        .update(verificationTokens)
        .set({ usedAt: new Date().toISOString() })
        .where(
          and(
            eq(verificationTokens.id, found.id),
            isNull(verificationTokens.usedAt),
          ),
        )
        .returning({ id: verificationTokens.id });

      if (rows.length === 0) return false;

      await tx
        .update(users)
        // Bump sessionVersion in the same transaction: invalidates every
        // session JWT issued before this reset (checked in getSession).
        .set({ passwordHash, sessionVersion: sql`${users.sessionVersion} + 1` })
        .where(eq(users.id, found.userId));

      return true;
    }));

    if (!consumed) {
      return NextResponse.json({ error: 'Token ya utilizado' }, { status: 410 });
    }

    return NextResponse.json({
      message: 'Contraseña actualizada exitosamente',
    });
  } catch (error) {
    console.error('Reset password error:', error);
    return NextResponse.json(
      { error: INTERNAL_SERVER_ERROR_MESSAGE },
      { status: 500 },
    );
  }
}
