import { NextResponse } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import type { SessionUser } from '@/lib/auth';
import type { db as Db } from '@/lib/db';
import { availability } from '@/lib/db/schema';
import { requireRole } from '@/lib/api/auth-guard';
import { validate } from '@/lib/api/validators/common';
import {
  replaceDatesSchema,
  type ReplaceDatesInput,
} from '@/lib/api/validators/availability';
import { conflict, serverError } from '@/lib/api/errors';
import { hasOverlap, type OverlapCheckRule } from './overlap';

export const DATES_OVERLAP_MESSAGE = 'Los intervalos se superponen entre sí';

/** True if any two submitted intervals overlap (reuses hasOverlap). */
export function hasDatesOverlaps(
  intervals: ReplaceDatesInput['intervals'],
): boolean {
  const rules: OverlapCheckRule[] = intervals.map((i, index) => ({
    id: String(index),
    dayOfWeek: 0, // same-day comparison; hasOverlap needs a day to compare
    specificDate: null,
    startTime: i.startTime,
    endTime: i.endTime,
    type: i.type,
  }));
  return rules.some((rule) => hasOverlap(rule, rules));
}

/**
 * Core of PUT /api/availability/dates. Atomic via db.transaction (libsql):
 * for every date, delete the professional's specificDate rows and insert the
 * new ones, all or nothing. Empty intervals clears the dates.
 */
export async function replaceDates(
  session: SessionUser | null,
  body: unknown,
  database: typeof Db,
): Promise<NextResponse> {
  try {
    const auth = requireRole(session, 'professional');
    if (!('user' in auth)) return auth;
    const { user } = auth;

    const parsed = validate(replaceDatesSchema, body);
    if ('response' in parsed) return parsed.response;
    const { dates, intervals } = parsed.data;

    if (hasDatesOverlaps(intervals)) {
      return conflict(DATES_OVERLAP_MESSAGE);
    }

    const rows = await database.transaction(async (tx) => {
      await tx
        .delete(availability)
        .where(
          and(
            eq(availability.professionalId, user.id),
            inArray(availability.specificDate, dates),
          ),
        );

      if (intervals.length === 0) return [];

      // blocked → isAvailable=false, others true: same inference as POST /api/availability
      return tx
        .insert(availability)
        .values(
          dates.flatMap((date) =>
            intervals.map((i) => ({
              id: randomUUID(),
              professionalId: user.id,
              dayOfWeek: null,
              specificDate: date,
              startTime: i.startTime,
              endTime: i.endTime,
              type: i.type,
              isAvailable: i.type !== 'blocked',
              label: i.label ?? null,
            })),
          ),
        )
        .returning();
    });

    rows.sort(
      (a, b) =>
        (a.specificDate ?? '').localeCompare(b.specificDate ?? '') ||
        a.startTime.localeCompare(b.startTime),
    );
    return NextResponse.json({ availability: rows });
  } catch (error) {
    console.error('[availability/dates] PUT error:', error);
    return serverError(error);
  }
}
