import type { DayIntervalDraft } from "./group";

/** Same cap as PUT /api/availability/dates (MAX_DATES_PER_REQUEST). */
export const MAX_RANGE_DATES = 90;

const pad = (n: number) => String(n).padStart(2, "0");

export function toDateString(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDateString(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Inclusive list of YYYY-MM-DD between two dates (any order), capped at MAX_RANGE_DATES. */
export function expandDateRange(a: string, b: string): string[] {
  const [from, to] = a <= b ? [a, b] : [b, a];
  const out: string[] = [];
  const cur = parseDateString(from);
  const end = parseDateString(to);
  while (cur <= end && out.length < MAX_RANGE_DATES) {
    out.push(toDateString(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return out;
}

export function fullDayInterval(label?: string): DayIntervalDraft {
  const l = label?.trim();
  return {
    startTime: "00:00",
    endTime: "23:59",
    type: "blocked",
    ...(l ? { label: l } : {}),
  };
}

interface DateRow {
  specificDate: string | null;
  startTime: string;
  endTime: string;
  type: "regular" | "break" | "blocked";
}

/** True when the rows are a single full-day block (as written by the dates endpoint). */
export function isFullDayRows(
  rows: Pick<DateRow, "startTime" | "endTime" | "type">[],
): boolean {
  return rows.some(
    (r) => r.type === "blocked" && r.startTime <= "00:00" && r.endTime >= "23:59",
  );
}

/** date → "full" (full-day block) | "partial" for every date with exception rows. */
export function exceptionKinds(rows: DateRow[]): Map<string, "full" | "partial"> {
  const byDate = new Map<string, DateRow[]>();
  for (const r of rows) {
    if (!r.specificDate) continue;
    const list = byDate.get(r.specificDate) ?? [];
    list.push(r);
    byDate.set(r.specificDate, list);
  }
  const out = new Map<string, "full" | "partial">();
  for (const [date, list] of byDate) out.set(date, isFullDayRows(list) ? "full" : "partial");
  return out;
}
