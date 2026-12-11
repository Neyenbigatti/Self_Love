/**
 * Tests for calendar/date-block helpers.
 * Run with: npx tsx lib/availability/calendar.test.ts
 */
import {
  toDateString,
  expandDateRange,
  exceptionKinds,
  fullDayInterval,
  isFullDayRows,
  MAX_RANGE_DATES,
} from "./calendar";
import { countNewlyUncoveredOnDates, type ConflictAppointment, type ConflictInterval } from "./conflicts";

let passed = 0;
let failed = 0;
function assert(c: boolean, label: string) {
  if (c) { console.log(`  ✅ ${label}`); passed++; }
  else { console.log(`  ❌ ${label}`); failed++; }
}
const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

console.log("\ntoDateString / expandDateRange");
assert(toDateString(new Date(2030, 0, 5)) === "2030-01-05", "formats local date");
assert(eq(expandDateRange("2030-01-05", "2030-01-05"), ["2030-01-05"]), "single day");
assert(eq(expandDateRange("2030-01-30", "2030-02-02"), ["2030-01-30", "2030-01-31", "2030-02-01", "2030-02-02"]), "crosses month");
assert(eq(expandDateRange("2030-02-28", "2030-03-01"), ["2030-02-28", "2030-03-01"]), "non-leap february");
assert(eq(expandDateRange("2030-01-03", "2030-01-01"), ["2030-01-01", "2030-01-02", "2030-01-03"]), "reversed range is normalized");
assert(expandDateRange("2030-01-01", "2031-01-01").length === MAX_RANGE_DATES, "capped at MAX_RANGE_DATES (90)");

console.log("\nfullDayInterval / isFullDayRows / exceptionKinds");
assert(eq(fullDayInterval("Feriado"), { startTime: "00:00", endTime: "23:59", type: "blocked", label: "Feriado" }), "full day with label");
assert(eq(fullDayInterval(""), { startTime: "00:00", endTime: "23:59", type: "blocked" }), "full day without label");
const R = (specificDate: string, startTime: string, endTime: string, type: "regular" | "break" | "blocked" = "blocked") => ({ specificDate, startTime, endTime, type });
assert(isFullDayRows([R("2030-01-01", "00:00", "23:59")]), "single full-day blocked row");
assert(!isFullDayRows([R("2030-01-01", "10:00", "12:00")]), "partial is not full day");
assert(!isFullDayRows([]), "empty is not full day");
const kinds = exceptionKinds([R("2030-01-01", "00:00", "23:59"), R("2030-01-02", "10:00", "12:00"), R("2030-01-02", "15:00", "16:00")]);
assert(kinds.get("2030-01-01") === "full" && kinds.get("2030-01-02") === "partial" && kinds.size === 2, "kinds per date");

console.log("\ncountNewlyUncoveredOnDates");
const I = (startTime: string, endTime: string, type: ConflictInterval["type"] = "regular"): ConflictInterval => ({ startTime, endTime, type });
const A = (date: string, startTime: string, endTime: string, status = "confirmed"): ConflictAppointment => ({ date, startTime, endTime, status });
// 2030-01-07 Monday, 2030-01-08 Tuesday
const weekly = [{ dayOfWeek: 1, ...I("09:00", "17:00") }, { dayOfWeek: 2, ...I("09:00", "17:00") }];
const now = { today: "2029-12-31", time: "10:00" };
const appts = [A("2030-01-07", "10:00", "11:00"), A("2030-01-08", "10:00", "11:00"), A("2030-01-09", "10:00", "11:00")];
const dates = ["2030-01-07", "2030-01-08", "2030-01-09"];
assert(countNewlyUncoveredOnDates(appts, dates, weekly, [], [I("00:00", "23:59", "blocked")], now) === 2, "full block counts only days with weekly coverage");
assert(countNewlyUncoveredOnDates(appts, dates, weekly, [], [I("12:00", "13:00", "blocked")], now) === 0, "partial block elsewhere → 0");
assert(countNewlyUncoveredOnDates(appts, dates, weekly, [], [I("10:00", "10:30", "blocked")], now) === 2, "partial block over appointments");
const existing = [{ specificDate: "2030-01-07", ...I("00:00", "23:59", "blocked") }];
assert(countNewlyUncoveredOnDates([A("2030-01-07", "10:00", "11:00")], ["2030-01-07"], weekly, existing, [], now) === 0, "clearing an existing block never uncovers");
assert(countNewlyUncoveredOnDates([A("2030-01-07", "10:00", "11:00")], ["2030-01-07"], weekly, [], [I("00:00", "23:59", "blocked")], now) === 1, "single date");
assert(countNewlyUncoveredOnDates([A("2030-01-07", "10:00", "11:00")], ["2030-01-07"], weekly, existing, [I("00:00", "23:59", "blocked")], now) === 0, "already blocked → 0");
assert(countNewlyUncoveredOnDates([A("2030-01-07", "10:00", "11:00", "cancelled")], ["2030-01-07"], weekly, [], [I("00:00", "23:59", "blocked")], now) === 0, "cancelled ignored");
assert(countNewlyUncoveredOnDates([A("2029-12-24", "10:00", "11:00")], ["2029-12-24"], weekly, [], [I("00:00", "23:59", "blocked")], now) === 0, "past ignored");

console.log(`\n  ${passed}/${passed + failed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
