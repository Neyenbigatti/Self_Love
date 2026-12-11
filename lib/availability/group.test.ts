/**
 * Tests for availability grouping/validation helpers.
 * Run with: npx tsx lib/availability/group.test.ts
 */

import {
  WEEK_ORDER,
  groupAvailability,
  validateDayIntervals,
  type GroupableRule,
} from "./group";

let passed = 0;
let failed = 0;

function assert(condition: boolean, label: string) {
  if (condition) {
    console.log(`  ✅ ${label}`);
    passed++;
  } else {
    console.log(`  ❌ ${label}`);
    failed++;
  }
}

function rule(p: Partial<GroupableRule> & { id: string }): GroupableRule {
  return {
    dayOfWeek: 1,
    specificDate: null,
    startTime: "09:00",
    endTime: "10:00",
    type: "regular",
    label: null,
    ...p,
  };
}

console.log("\n# groupAvailability");
{
  const g = groupAvailability([
    rule({ id: "a", dayOfWeek: 1, startTime: "14:00", endTime: "18:00" }),
    rule({ id: "b", dayOfWeek: 1, startTime: "09:00", endTime: "13:00" }),
    rule({ id: "c", dayOfWeek: 1, startTime: "13:00", endTime: "14:00", type: "break" }),
    rule({ id: "d", dayOfWeek: null, specificDate: "2026-12-25", startTime: "10:00" }),
    rule({ id: "e", dayOfWeek: null, specificDate: "2026-01-01" }),
    rule({ id: "f", dayOfWeek: null, specificDate: "2026-12-25", startTime: "08:00" }),
  ]);
  assert(g.weekly.length === 7, "always 7 days");
  assert(
    g.weekly.map((d) => d.dayOfWeek).join(",") === WEEK_ORDER.join(","),
    "days follow WEEK_ORDER (Lunes first)",
  );
  assert(WEEK_ORDER[0] === 1 && WEEK_ORDER[6] === 0, "Lunes first, Domingo last");
  const mon = g.weekly[0];
  assert(mon.intervals.map((i) => i.id).join("") === "bca", "monday sorted chronologically");
  assert(g.weekly[1].intervals.length === 0, "empty day has no intervals");
  assert(g.exceptions.length === 2, "one group per date");
  assert(g.exceptions[0].date === "2026-01-01", "exceptions sorted by date");
  assert(g.exceptions[1].rules.map((r) => r.id).join("") === "fd", "exception rules sorted by time");
}
{
  const g = groupAvailability([]);
  assert(g.weekly.length === 7 && g.exceptions.length === 0, "empty input");
}

console.log("\n# validateDayIntervals");
{
  const ok = [
    { startTime: "09:00", endTime: "13:00", type: "regular" as const },
    { startTime: "13:00", endTime: "14:00", type: "regular" as const },
  ];
  assert(validateDayIntervals(ok) === null, "adjacent regular intervals are valid");
  assert(validateDayIntervals([]) === null, "empty is valid");
  assert(
    validateDayIntervals([{ startTime: "10:00", endTime: "10:00", type: "regular" }]) ===
      "La hora de inicio debe ser anterior a la hora de fin",
    "start == end rejected",
  );
  assert(
    validateDayIntervals([{ startTime: "11:00", endTime: "10:00", type: "break" }]) ===
      "La hora de inicio debe ser anterior a la hora de fin",
    "start > end rejected",
  );
  assert(
    validateDayIntervals([{ startTime: "", endTime: "10:00", type: "regular" }]) ===
      "Completá la hora de inicio y fin de todos los intervalos",
    "missing time rejected",
  );
  assert(
    validateDayIntervals([
      { startTime: "09:00", endTime: "12:00", type: "regular" },
      { startTime: "11:00", endTime: "13:00", type: "regular" },
    ]) === "Los horarios de disponibilidad se superponen entre sí",
    "regular overlap rejected",
  );
  assert(
    validateDayIntervals([
      { startTime: "09:00", endTime: "13:00", type: "regular" },
      { startTime: "11:00", endTime: "12:00", type: "break" },
    ]) === null,
    "break inside regular is valid",
  );
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
