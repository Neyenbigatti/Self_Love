import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { appointments, users } from '@/lib/db/schema';
import { eq, and, gte, lte, ne, sql, type SQL } from 'drizzle-orm';
import { getSession } from '@/lib/auth';
import { requireRole } from '@/lib/api/auth-guard';
import { serverError } from '@/lib/api/errors';
import { startOfWeek, endOfWeek, startOfMonth, endOfMonth, subDays, subWeeks, format } from 'date-fns';

// ─── GET /api/dashboard/stats ────────────────────────────────────────────────
// Professional only: return aggregated statistics for the dashboard.
export async function GET() {
  try {
    const session = await getSession();
    const auth = requireRole(session, 'professional');
    if (!('user' in auth)) return auth;
    const { user } = auth;

    const now = new Date();
    const today = format(now, 'yyyy-MM-dd');

    const weekStart = format(startOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd');
    const weekEnd = format(endOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd');

    const monthStart = format(startOfMonth(now), 'yyyy-MM-dd');

    // Trend comparison periods
    const sameDayLastWeek = format(subDays(now, 7), 'yyyy-MM-dd');
    const lastWeekStart = format(startOfWeek(subWeeks(now, 1), { weekStartsOn: 1 }), 'yyyy-MM-dd');
    const lastWeekEnd = format(endOfWeek(subWeeks(now, 1), { weekStartsOn: 1 }), 'yyyy-MM-dd');

    const profId = user.id;

    // ── 2 queries in parallel (conditional aggregates, one round-trip each) ──
    const sumIf = (cond: SQL) => sql<number>`coalesce(sum(case when ${cond} then 1 else 0 end), 0)`;

    const [[apptRow], [patRow]] = await Promise.all([
      db
        .select({
          todayCount: sumIf(and(eq(appointments.date, today), ne(appointments.status, 'cancelled'))!),
          todayCompleted: sumIf(and(eq(appointments.date, today), eq(appointments.status, 'completed'))!),
          weekConfirmed: sumIf(
            and(gte(appointments.date, weekStart), lte(appointments.date, weekEnd), eq(appointments.status, 'confirmed'))!,
          ),
          pendingCount: sumIf(eq(appointments.status, 'pending')),
          lastWeekTodayCount: sumIf(
            and(eq(appointments.date, sameDayLastWeek), ne(appointments.status, 'cancelled'))!,
          ),
          lastWeekConfirmedCount: sumIf(
            and(
              gte(appointments.date, lastWeekStart),
              lte(appointments.date, lastWeekEnd),
              eq(appointments.status, 'confirmed'),
            )!,
          ),
        })
        .from(appointments)
        .where(eq(appointments.professionalId, profId)),

      db
        .select({
          totalPats: sql<number>`count(*)`,
          newThisMonth: sumIf(gte(users.createdAt, monthStart)),
          patientsBeforeMonth: sumIf(lte(users.createdAt, monthStart)),
        })
        .from(users)
        .where(eq(users.role, 'patient')),
    ]);

    const todayCount = Number(apptRow.todayCount);
    const todayCompleted = Number(apptRow.todayCompleted);
    const weekConfirmed = Number(apptRow.weekConfirmed);
    const pendingCount = Number(apptRow.pendingCount);
    const lastWeekTodayCount = Number(apptRow.lastWeekTodayCount);
    const lastWeekConfirmedCount = Number(apptRow.lastWeekConfirmedCount);
    const totalPats = Number(patRow.totalPats);
    const newThisMonth = Number(patRow.newThisMonth);
    const patientsBeforeMonth = Number(patRow.patientsBeforeMonth);

    // ── Compute trend percentages ───────────────────────────────────────────
    const calcTrend = (current: number, previous: number): number => {
      if (previous === 0) return current > 0 ? 100 : 0;
      return Math.round(((current - previous) / previous) * 100);
    };

    return NextResponse.json({
      stats: {
        appointmentsToday: todayCount,
        appointmentsTodayCompleted: todayCompleted,
        confirmedThisWeek: weekConfirmed,
        pendingCount,
        totalPatients: totalPats,
        newPatientsThisMonth: newThisMonth,
        trends: {
          appointmentsToday: calcTrend(todayCount, lastWeekTodayCount),
          confirmedThisWeek: calcTrend(weekConfirmed, lastWeekConfirmedCount),
          totalPatients: calcTrend(totalPats, patientsBeforeMonth),
        },
      },
    });
  } catch (error) {
    console.error('[dashboard/stats] GET error:', error);
    return serverError(error);
  }
}
