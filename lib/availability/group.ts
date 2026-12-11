import { hasOverlap, type OverlapCheckRule } from "./overlap";

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface GroupableRule {
  id: string;
  dayOfWeek: number | null;
  specificDate: string | null;
  startTime: string;
  endTime: string;
  type: "regular" | "break" | "blocked";
  label: string | null;
}

export interface DayGroup<T extends GroupableRule = GroupableRule> {
  dayOfWeek: number;
  intervals: T[];
}

export interface ExceptionGroup<T extends GroupableRule = GroupableRule> {
  date: string;
  rules: T[];
}

export interface DayIntervalDraft {
  startTime: string;
  endTime: string;
  type: "regular" | "break" | "blocked";
  label?: string;
}

// 0=Sunday … 6=Saturday. Displayed Lunes → Domingo.
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export const ERR_TIME_ORDER =
  "La hora de inicio debe ser anterior a la hora de fin";
export const ERR_TIME_MISSING =
  "Completá la hora de inicio y fin de todos los intervalos";
export const ERR_OVERLAP =
  "Los horarios de disponibilidad se superponen entre sí";

// ─── Grouping ───────────────────────────────────────────────────────────────────

const byStart = (a: GroupableRule, b: GroupableRule) =>
  a.startTime.localeCompare(b.startTime) || a.endTime.localeCompare(b.endTime);

/** 7 weekly day groups (always) + exceptions grouped by date, all sorted. */
export function groupAvailability<T extends GroupableRule>(
  rules: T[],
): { weekly: DayGroup<T>[]; exceptions: ExceptionGroup<T>[] } {
  const weekly: DayGroup<T>[] = WEEK_ORDER.map((dayOfWeek) => ({
    dayOfWeek,
    intervals: rules
      .filter((r) => r.specificDate === null && r.dayOfWeek === dayOfWeek)
      .sort(byStart),
  }));

  const byDate = new Map<string, T[]>();
  for (const r of rules) {
    if (r.specificDate === null) continue;
    const list = byDate.get(r.specificDate) ?? [];
    list.push(r);
    byDate.set(r.specificDate, list);
  }
  const exceptions = [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, list]) => ({ date, rules: list.sort(byStart) }));

  return { weekly, exceptions };
}

// ─── Validation ─────────────────────────────────────────────────────────────────

/** Returns a Spanish error message, or null when the day's intervals are valid. */
export function validateDayIntervals(
  intervals: DayIntervalDraft[],
): string | null {
  if (intervals.some((i) => !i.startTime || !i.endTime)) return ERR_TIME_MISSING;
  if (intervals.some((i) => i.startTime >= i.endTime)) return ERR_TIME_ORDER;

  const rules: OverlapCheckRule[] = intervals.map((i, index) => ({
    id: String(index),
    dayOfWeek: 0,
    specificDate: null,
    startTime: i.startTime,
    endTime: i.endTime,
    type: i.type,
  }));
  if (rules.some((r) => hasOverlap(r, rules))) return ERR_OVERLAP;
  return null;
}
