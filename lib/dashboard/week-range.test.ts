/**
 * Run with: npx tsx lib/dashboard/week-range.test.ts
 */
import { getWeekDays, getWeekRange } from './week-range'

let failed = 0
function assert(c: boolean, label: string) {
  if (c) console.log(`  ✅ ${label}`)
  else { console.log(`  ❌ ${label}`); failed++ }
}
const fmt = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

// Wednesday 2030-01-09 → Mon 7 … Sun 13
const mid = getWeekDays(new Date(2030, 0, 9))
assert(mid.length === 7, 'returns 7 days')
assert(fmt(mid[0]) === '2030-01-07' && mid[0].getDay() === 1, 'starts on Monday')
assert(fmt(mid[6]) === '2030-01-13' && mid[6].getDay() === 0, 'ends on Sunday')

// Crosses month boundary: Thursday 2030-01-31 → Mon 28 Jan … Sun 3 Feb
const cross = getWeekDays(new Date(2030, 0, 31))
assert(cross.map(fmt).join(',') ===
  '2030-01-28,2030-01-29,2030-01-30,2030-01-31,2030-02-01,2030-02-02,2030-02-03',
  'week crossing month boundary')

// Sunday "today" stays in the same Mon–Sun week
const sun = getWeekDays(new Date(2030, 0, 13))
assert(fmt(sun[0]) === '2030-01-07' && fmt(sun[6]) === '2030-01-13', 'Sunday today → week ending that Sunday')

// Fetch range includes Saturday and Sunday
const r = getWeekRange(new Date(2030, 0, 31))
assert(r.startDate === '2030-01-28' && r.endDate === '2030-02-03', 'range Mon–Sun (incl. Sat/Sun)')
assert(getWeekRange(new Date(2030, 0, 13)).endDate === '2030-01-13', 'Sunday today range end')

if (failed) { console.log(`\n${failed} failed`); process.exit(1) }
console.log('\nall passed')
export {}
