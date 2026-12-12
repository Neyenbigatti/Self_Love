// ─── Types ──────────────────────────────────────────────────────────────────────

export interface ConflictInterval {
  startTime: string;
  endTime: string;
  type: "regular" | "break" | "blocked";
}

/** Subset of the /api/appointments payload needed for counting. */
export interface ConflictAppointment {
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  status: string;
}

export interface ConflictNow {
  /** Local date, YYYY-MM-DD */
  today: string;
  /** Local time, HH:mm */
  time: string;
}

// ─── Helpers ────────────────────────────────────────────────────────────────────

function weekdayOf(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).getDay();
}

/** Appointment fully inside a regular interval and not touching any break/blocked one. */
function isCovered(a: ConflictAppointment, intervals: ConflictInterval[]): boolean {
  const inRegular = intervals.some(
    (i) => i.type === "regular" && a.startTime >= i.startTime && a.endTime <= i.endTime,
  );
  if (!inRegular) return false;
  return !intervals.some(
    (i) => i.type !== "regular" && a.startTime < i.endTime && a.endTime > i.startTime,
  );
}

// ─── countNewlyUncovered ────────────────────────────────────────────────────────

/**
 * Upcoming active (pending/confirmed) appointments on `dayOfWeek` that were
 * covered by the day's old intervals but are no longer covered by the new ones.
 * Past appointments (date < today, or today and already started) are ignored.
 */
export function countNewlyUncovered(
  appointments: ConflictAppointment[],
  dayOfWeek: number,
  oldIntervals: ConflictInterval[],
  newIntervals: ConflictInterval[],
  now: ConflictNow,
): number {
  return appointments.filter((a) => {
    if (a.status !== "pending" && a.status !== "confirmed") return false;
    if (a.date < now.today) return false;
    if (a.date === now.today && a.startTime < now.time) return false;
    if (weekdayOf(a.date) !== dayOfWeek) return false;
    return isCovered(a, oldIntervals) && !isCovered(a, newIntervals);
  }).length;
}

// ─── countNewlyUncoveredOnDates ─────────────────────────────────────────────────

/**
 * Upcoming active appointments on any of `dates` that were covered by the
 * weekly regular intervals plus the date's existing exception rows, but are
 * no longer covered once the date's exception rows are replaced by `newIntervals`.
 */
export function countNewlyUncoveredOnDates(
  appointments: ConflictAppointment[],
  dates: string[],
  weeklyRules: (ConflictInterval & { dayOfWeek: number | null })[],
  existingDateRules: (ConflictInterval & { specificDate: string | null })[],
  newIntervals: ConflictInterval[],
  now: ConflictNow,
): number {
  return dates.reduce((total, date) => {
    const weekly = weeklyRules.filter((r) => r.dayOfWeek === weekdayOf(date));
    const existing = existingDateRules.filter((r) => r.specificDate === date);
    return (
      total +
      countNewlyUncovered(
        appointments.filter((a) => a.date === date),
        weekdayOf(date),
        [...weekly, ...existing],
        [...weekly, ...newIntervals],
        now,
      )
    );
  }, 0);
}
