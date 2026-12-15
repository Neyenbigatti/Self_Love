/**
 * Run with: npx tsx lib/appointments/upcoming.test.ts
 */
import { isUpcomingAppointment } from './upcoming'

let failed = 0
function assert(c: boolean, label: string) {
  if (c) console.log(`  ✅ ${label}`)
  else { console.log(`  ❌ ${label}`); failed++ }
}

const today = new Date(2030, 0, 7)
const future = new Date(2030, 0, 10)
const past = new Date(2030, 0, 1)
const up = (date: Date, status: string) =>
  isUpcomingAppointment({ date, status } as never, today)

assert(up(today, 'pending'), 'pending today shown')
assert(up(today, 'confirmed'), 'confirmed today shown')
assert(up(future, 'pending'), 'pending future shown')
assert(up(future, 'confirmed'), 'confirmed future shown')
assert(!up(today, 'completed'), 'completed today hidden')
assert(!up(future, 'completed'), 'completed future hidden')
assert(!up(future, 'cancelled'), 'cancelled hidden')
assert(!up(past, 'pending'), 'past pending hidden')

if (failed) { console.log(`${failed} failed`); process.exit(1) }
console.log('all passed')
