/**
 * Tests for appointment-conflict counting helpers.
 * Run with: npx tsx lib/availability/conflicts.test.ts
 */
import { countNewlyUncovered, type ConflictAppointment, type ConflictInterval } from "./conflicts";

let passed = 0;
let failed = 0;
function assert(c: boolean, label: string) {
  if (c) { console.log(`  ✅ ${label}`); passed++; }
  else { console.log(`  ❌ ${label}`); failed++; }
}

const I = (startTime: string, endTime: string, type: ConflictInterval["type"] = "regular"): ConflictInterval => ({ startTime, endTime, type });
// 2030-01-07 is a Monday (dayOfWeek 1); 2030-01-08 Tuesday
const A = (date: string, startTime: string, endTime: string, status = "confirmed"): ConflictAppointment => ({ date, startTime, endTime, status });
const now = { today: "2029-12-31", time: "10:00" };
const oldDay = [I("09:00", "17:00")];

console.log("\nclear day");
assert(countNewlyUncovered([A("2030-01-07", "10:00", "11:00"), A("2030-01-14", "12:00", "13:00")], 1, oldDay, [], now) === 2, "clearing counts all covered weekday appointments");
assert(countNewlyUncovered([A("2030-01-08", "10:00", "11:00")], 1, oldDay, [], now) === 0, "other weekday not counted");

console.log("\nshorten / remove / change");
const appts = [A("2030-01-07", "10:00", "11:00"), A("2030-01-07", "15:00", "16:00")];
assert(countNewlyUncovered(appts, 1, oldDay, [I("09:00", "12:00")], now) === 1, "shortened interval uncovers the afternoon one");
assert(countNewlyUncovered(appts, 1, oldDay, [I("09:00", "17:00")], now) === 0, "unchanged → 0");
assert(countNewlyUncovered(appts, 1, oldDay, [I("09:00", "17:00"), I("08:00", "09:00")], now) === 0, "extending → 0");
assert(countNewlyUncovered(appts, 1, oldDay, [I("09:00", "11:00"), I("14:00", "17:00")], now) === 0, "split with gap not touching appointments → 0");
assert(countNewlyUncovered(appts, 1, oldDay, [I("09:00", "10:30")], now) === 2, "appointment crossing end of interval is uncovered");
assert(countNewlyUncovered(appts, 1, oldDay, [I("09:00", "17:00"), I("10:30", "11:30", "break")], now) === 1, "new break over appointment counts");
assert(countNewlyUncovered(appts, 1, oldDay, [I("09:00", "17:00", "blocked")], now) === 2, "blocked row gives no availability");
assert(countNewlyUncovered([A("2030-01-07", "18:00", "19:00")], 1, oldDay, [], now) === 0, "appointments already outside old availability not counted");

console.log("\npast / cancelled");
assert(countNewlyUncovered([A("2029-12-30", "10:00", "11:00")], 1, oldDay, [], { today: "2029-12-31", time: "10:00" }) === 0, "past date not counted");
assert(countNewlyUncovered([A("2030-01-07", "10:00", "11:00", "cancelled")], 1, oldDay, [], now) === 0, "cancelled not counted");
assert(countNewlyUncovered([A("2030-01-07", "10:00", "11:00", "completed")], 1, oldDay, [], now) === 0, "completed not counted");
assert(countNewlyUncovered([A("2029-12-31", "09:00", "10:00")], 1, oldDay, [], { today: "2029-12-31", time: "10:00" }) === 0, "today but already started → not counted (2029-12-31 is Monday)");
assert(countNewlyUncovered([A("2029-12-31", "11:00", "12:00")], 1, oldDay, [], { today: "2029-12-31", time: "10:00" }) === 1, "today later → counted");

console.log(`\n  ${passed}/${passed + failed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
