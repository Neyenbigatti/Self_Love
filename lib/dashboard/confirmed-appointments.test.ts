/**
 * Run with: npx tsx lib/dashboard/confirmed-appointments.test.ts
 */
import { filterConfirmed } from './confirmed-appointments'

let failed = 0
function assert(c: boolean, label: string) {
  if (c) console.log(`  ✅ ${label}`)
  else { console.log(`  ❌ ${label}`); failed++ }
}

const week = [
  { id: 'a', status: 'confirmed', date: '2030-01-07', startTime: '09:00' },
  { id: 'b', status: 'pending', date: '2030-01-07', startTime: '10:00' },
  { id: 'c', status: 'cancelled', date: '2030-01-08', startTime: '09:00' },
  { id: 'd', status: 'confirmed', date: '2030-01-09', startTime: '11:00' },
  { id: 'e', status: 'completed', date: '2030-01-10', startTime: '11:00' },
]

const out = filterConfirmed(week)
assert(out.map((a) => a.id).join(',') === 'a,d', 'keeps only confirmed, preserving order')
assert(out[0] === week[0], 'returns the same row objects (no field loss)')
assert(week.length === 5, 'does not mutate the input')
assert(filterConfirmed([]).length === 0, 'empty input → empty output')
assert(filterConfirmed([week[1], week[2]]).length === 0, 'no confirmed rows → empty output')

if (failed) { console.log(`\n${failed} failed`); process.exit(1) }
console.log('\nall passed')
export {}
