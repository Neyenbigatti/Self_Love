/**
 * Calendar hour-range tests (pure function).
 * Run with: npx tsx lib/calendar/hour-range.test.ts
 */
import { computeHourRange } from '@/lib/calendar/hour-range';

let passed = 0;
let failed = 0;
function assert(c: boolean, label: string) {
  if (c) { console.log(`  ✅ ${label}`); passed++; } else { console.log(`  ❌ ${label}`); failed++; }
}
function eq(apts: { startTime: string; endTime: string }[], s: number, e: number, label: string) {
  const r = computeHourRange(apts);
  assert(r.startHour === s && r.endHour === e, `${label} (got ${r.startHour}..${r.endHour})`);
}

eq([], 8, 20, 'no appointments -> 8..20');
eq([{ startTime: '10:00', endTime: '11:00' }], 8, 20, 'inside default range');
eq([{ startTime: '19:30', endTime: '21:30' }], 8, 22, '19:30-21:30 -> 8..22');
eq([{ startTime: '20:00', endTime: '21:00' }], 8, 21, 'end exactly 21:00 -> 21');
eq([{ startTime: '07:15', endTime: '08:00' }], 7, 20, '07:15 start -> 7');
eq([{ startTime: '23:30', endTime: '24:00' }], 8, 24, '23:30-24:00 -> 24');
eq([{ startTime: '23:30', endTime: '00:30' }], 8, 24, 'end past midnight clamps to 24');
eq([{ startTime: '00:10', endTime: '01:00' }], 0, 20, 'start clamps at 0');
eq([{ startTime: '06:00', endTime: '07:00' }, { startTime: '19:00', endTime: '22:10' }], 6, 23, 'multiple');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
