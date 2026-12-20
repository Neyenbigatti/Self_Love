/**
 * Run with: npx tsx lib/dashboard/appointment-detail.test.ts
 */
import { buildAppointmentDetail, formatDuration, statusLabel } from './appointment-detail'

let failed = 0
function assert(c: boolean, label: string) {
  if (c) console.log(`  ✅ ${label}`)
  else { console.log(`  ❌ ${label}`); failed++ }
}

assert(formatDuration('09:00', '09:45') === '45 min', 'duration 45 min')
assert(formatDuration('09:00', '10:00') === '1 h', 'duration 1 h')
assert(formatDuration('09:00:00', '10:30:00') === '1 h 30 min', 'duration 1 h 30 min (HH:mm:ss)')
assert(statusLabel('confirmed') === 'Confirmado' && statusLabel('pending') === 'Pendiente', 'status labels')
assert(statusLabel('completed') === 'Completado' && statusLabel('cancelled') === 'Cancelado', 'status labels 2')
assert(statusLabel('weird') === 'weird' && statusLabel(undefined) === null, 'unknown status passthrough / missing null')

const d = buildAppointmentDetail({
  id: 'x', date: '2025-12-22', startTime: '09:00', endTime: '09:45:00',
  patientName: 'Ana Pérez', treatmentType: 'Limpieza', status: 'confirmed', notes: 'Alergia',
})
assert(d.patientName === 'Ana Pérez' && d.treatment === 'Limpieza', 'name and treatment')
assert(d.dateLabel === 'lunes 22 de diciembre', `date label (${d.dateLabel})`)
assert(d.timeRange === '09:00 – 09:45' && d.duration === '45 min', 'range and duration')
assert(d.statusLabel === 'Confirmado' && d.status === 'confirmed' && d.notes === 'Alergia', 'status and notes')

const m = buildAppointmentDetail({ date: '2025-12-22', startTime: '09:00', endTime: '09:30', patientName: 'Luis', notes: '  ' })
assert(m.treatment === null && m.statusLabel === null && m.notes === null, 'missing fields are null; blank notes dropped')

const p = buildAppointmentDetail({
  date: '2025-12-22', startTime: '09:00', endTime: '09:30', patientName: 'Ana María Pérez', patientPhone: ' 011 15 5555-0000 ',
})
assert(p.patientPhone === '011 15 5555-0000', 'phone trimmed, shown as typed')
assert(p.whatsappUrl === 'https://wa.me/5491155550000?text=Hola%20Ana!', `whatsapp url with first-name greeting (${p.whatsappUrl})`)
const bad = buildAppointmentDetail({ date: '2025-12-22', startTime: '09:00', endTime: '09:30', patientName: 'Ana', patientPhone: '123' })
assert(bad.patientPhone === '123' && bad.whatsappUrl === null, 'unnormalizable phone: text only, no link')
const none = buildAppointmentDetail({ date: '2025-12-22', startTime: '09:00', endTime: '09:30', patientName: 'Ana', patientPhone: null })
assert(none.patientPhone === null && none.whatsappUrl === null, 'null phone -> null/null')
assert(m.patientPhone === null && m.whatsappUrl === null, 'missing phone -> null/null')
const blank = buildAppointmentDetail({ date: '2025-12-22', startTime: '09:00', endTime: '09:30', patientName: 'Ana', patientPhone: '  ' })
assert(blank.patientPhone === null && blank.whatsappUrl === null, 'blank phone -> null')

if (failed) { console.log(`\n${failed} failed`); process.exit(1) }
console.log('\nall passed')
