/**
 * Run with: npx tsx lib/dashboard/day-cards.test.ts
 */
import { buildDayCards, type DayRule, type DayAppointment } from './day-cards'

let failed = 0
function assert(c: boolean, label: string) {
  if (c) console.log(`  ✅ ${label}`)
  else { console.log(`  ❌ ${label}`); failed++ }
}

const rule = (type: string, s: string, e: string, label: string | null = null): DayRule =>
  ({ dayOfWeek: 1, startTime: s, endTime: e, type, label })
const appt = (s: string, e: string, name = 'Ana Pérez'): DayAppointment =>
  ({ date: '2030-01-07', startTime: s, endTime: e, patientName: name })

const regular = rule('regular', '09:00', '18:00')

const a = buildDayCards([regular], [appt('09:00', '09:45')], 1)
assert(a.length === 1, '45-min appointment → one card')
assert(a[0].time === '09:00 – 09:45' && a[0].title === 'Ana' && a[0].type === 'appointment', 'range and first name')

const b = buildDayCards([regular, rule('break', '13:00', '14:00', 'Almuerzo')], [], 1)
assert(b.length === 1, '1h break → one card')
assert(b[0].time === '13:00 – 14:00' && b[0].title === 'Almuerzo' && b[0].type === 'break', 'break range and label')

const bl = buildDayCards([regular, rule('blocked', '16:00', '17:00')], [], 1)
assert(bl.length === 1 && bl[0].type === 'blocked' && bl[0].title === 'Blocked', 'blocked → one card')

const c = buildDayCards([regular], [appt('09:15', '10:00:00')], 1)
assert(c.length === 1 && c[0].time === '09:15 – 10:00', 'unaligned 09:15 appointment, HH:mm:ss end normalized')

const d = buildDayCards(
  [regular, rule('break', '13:00', '14:00')],
  [appt('15:00', '15:30', 'Luis'), appt('09:00', '09:45')],
  1,
)
assert(d.map((x) => x.time).join('|') === '09:00 – 09:45|13:00 – 14:00|15:00 – 15:30', 'sorted by start time')
assert(new Set(d.map((x) => x.id)).size === d.length, 'unique ids')

const e = buildDayCards([regular], [appt('20:00', '20:30')], 1)
assert(e.length === 1 && e[0].time === '20:00 – 20:30', 'appointment outside rules still shown')
const f = buildDayCards([], [appt('10:00', '10:30')], 1)
assert(f.length === 1, 'appointment on day without rules still shown')

const g = buildDayCards([regular, rule('break', '07:00', '08:00')], [], 1)
assert(g.length === 0, 'break outside regular rules not shown (as before)')

const dateRule = (date: string, type: string, s: string, e: string, label: string | null = null): DayRule =>
  ({ dayOfWeek: null, specificDate: date, startTime: s, endTime: e, type, label })

const h = buildDayCards(
  [regular],
  [{ ...appt('09:00', '09:45'), status: 'cancelled' }, { ...appt('10:00', '10:45', 'Luis'), status: 'confirmed' }],
  1,
  '2030-01-07',
)
assert(h.length === 1 && h[0].title === 'Luis', 'cancelled appointment excluded')
const h2 = buildDayCards(
  [regular],
  (['pending', 'confirmed', 'completed'] as const).map((s, i) => ({ ...appt(`1${i}:00`, `1${i}:30`), status: s })),
  1,
  '2030-01-07',
)
assert(h2.length === 3, 'pending, confirmed and completed kept')

const i1 = buildDayCards([regular, dateRule('2030-01-07', 'blocked', '11:00', '12:30', 'Congreso')], [], 1, '2030-01-07')
assert(
  i1.length === 1 && i1[0].type === 'blocked' && i1[0].title === 'Congreso' && i1[0].time === '11:00 – 12:30',
  'date-specific blocked → one card with label and range',
)
const i2 = buildDayCards([regular, dateRule('2030-01-14', 'blocked', '11:00', '12:30', 'Otro')], [], 1, '2030-01-07')
assert(i2.length === 0, 'date-specific entry for another date ignored')
const i3 = buildDayCards([dateRule('2030-01-07', 'blocked', '00:00', '23:59')], [], 1, '2030-01-07')
assert(i3.length === 1 && i3[0].time === '00:00 – 23:59', 'date block shown even without regular rules')
const i4 = buildDayCards(
  [regular, rule('break', '13:00', '14:00', 'Almuerzo'), dateRule('2030-01-07', 'blocked', '15:00', '16:00')],
  [],
  1,
  '2030-01-07',
)
assert(i4.length === 2 && i4[0].type === 'break' && i4[1].type === 'blocked', 'weekly break still shown next to date block')

const j = buildDayCards([regular, rule('break', '13:00', '14:00')], [{ ...appt('09:00', '09:45'), id: 'a1', treatmentType: 'Limpieza' }], 1, '2030-01-07')
assert(j[0].type === 'appointment' && j[0].appointment?.id === 'a1' && j[0].appointment?.treatmentType === 'Limpieza', 'appointment card carries source appointment')
assert(j[1].type === 'break' && j[1].appointment === undefined, 'break card has no appointment')

if (failed) { console.log(`\n${failed} failed`); process.exit(1) }
console.log('\nall passed')
export {}
