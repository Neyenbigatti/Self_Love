import { NextResponse } from 'next/server';
import { and, eq, isNull } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import type { SessionUser } from '@/lib/auth';
import type { db as Db } from '@/lib/db';
import { availability } from '@/lib/db/schema';
import { requireRole } from '@/lib/api/auth-guard';
import { validate } from '@/lib/api/validators/common';
import {
  replaceDaySchema,
  type ReplaceDayInput,
} from '@/lib/api/validators/availability';
import { conflict, serverError } from '@/lib/api/errors';
import { hasOverlap, type OverlapCheckRule } from './overlap';

export const DAY_OVERLAP_MESSAGE =
  'Los intervalos se superponen entre sí';

/** True if any two submitted intervals overlap (reuses hasOverlap). */
export function hasDayOverlaps(
  dayOfWeek: number,
  intervals: ReplaceDayInput['intervals'],
): boolean {
  const rules: OverlapCheckRule[] = intervals.map((i, index) => ({
    id: String(index),
    dayOfWeek,
    specificDate: null,
    startTime: i.startTime,
    endTime: i.endTime,
    type: i.type,
  }));
  return rules.some((rule) => hasOverlap(rule, rules));
}

/**
 * Core of PUT /api/availability/day. Atomic via db.transaction (libsql):
 * delete the day's weekly rows and insert the new ones, all or nothing.
 */
export async function replaceDay(
  session: SessionUser | null,
  body: unknown,
  database: typeof Db,
): Promise<NextResponse> {
  try {
    const auth = requireRole(session, 'professional');
    if (!('user' in auth)) return auth;
    const { user } = auth;

    const parsed = validate(replaceDaySchema, body);
    if ('response' in parsed) return parsed.response;
    const { dayOfWeek, intervals } = parsed.data;

    if (hasDayOverlaps(dayOfWeek, intervals)) {
      return conflict(DAY_OVERLAP_MESSAGE);
    }

    const rows = await database.transaction(async (tx) => {
      await tx
        .delete(availability)
        .where(
          and(
            eq(availability.professionalId, user.id),
            eq(availability.dayOfWeek, dayOfWeek),
            isNull(availability.specificDate),
          ),
        );

      if (intervals.length === 0) return [];

      // break stays isAvailable=true, blocked is false: same inference as POST /api/availability
      return tx
        .insert(availability)
        .values(
          intervals.map((i) => ({
            id: randomUUID(),
            professionalId: user.id,
            dayOfWeek,
            specificDate: null,
            startTime: i.startTime,
            endTime: i.endTime,
            type: i.type,
            isAvailable: i.type !== 'blocked',
            label: i.label ?? null,
          })),
        )
        .returning();
    });

    rows.sort((a, b) => a.startTime.localeCompare(b.startTime));
    return NextResponse.json({ availability: rows });
  } catch (error) {
    console.error('[availability/day] PUT error:', error);
    return serverError(error);
  }
}
