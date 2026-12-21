/**
 * Tests for POST /api/appointments core (createAppointment) and the shared
 * booking guard against a TEMP DB.
 * Run with: npx tsx app/api/appointments/route.test.ts
 */
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { pathToFileURL } from 'url';

const dir = mkdtempSync(join(tmpdir(), 'selflove-appts-'));
process.env.TURSO_DB_URL = pathToFileURL(join(dir, 'test.db')).href;
delete process.env.TURSO_AUTH_TOKEN;

let passed = 0;
let failed = 0;
function assert(c: boolean, label: string) {
  if (c) { console.log(`  ✅ ${label}`); passed++; }
  else { console.log(`  ❌ ${label}`); failed++; }
}

const patient = { id: 'pat1', role: 'patient' } as never;
const pro = { id: 'pro1', role: 'professional' } as never;

function localDate(offsetDays: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

async function main() {
  const { db } = await import('@/lib/db');
  const { availability, appointments, users } = await import('@/lib/db/schema');
  const { createAppointment, listAppointments } = await import('./core');
  const { checkBookable } = await import('@/lib/availability/booking');
  const { timeStringSchema } = await import('@/lib/api/validators/common');

  await db.run(`CREATE TABLE users (
    id text PRIMARY KEY NOT NULL, email text NOT NULL UNIQUE, password_hash text NOT NULL,
    name text NOT NULL, phone text, role text NOT NULL, avatar text, date_of_birth text,
    gender text, address text, notes text, title text, clinic_name text,
    email_verified integer NOT NULL DEFAULT 0, email_verified_at text,
    session_version integer NOT NULL DEFAULT 0,
    created_at text NOT NULL DEFAULT (datetime('now')))`);
  // Patients book with the clinic professional, resolved server-side from users
  await db.insert(users).values({ id: 'pro1', email: 'pro1@t.com', passwordHash: 'x', name: 'Pro', role: 'professional' });
  await db.run(`CREATE TABLE availability (
    id text PRIMARY KEY NOT NULL, professional_id text NOT NULL,
    day_of_week integer, specific_date text,
    start_time text NOT NULL, end_time text NOT NULL,
    is_available integer NOT NULL, type text NOT NULL DEFAULT 'regular', label text)`);
  await db.run(`CREATE TABLE appointments (
    id text PRIMARY KEY NOT NULL, patient_id text NOT NULL, professional_id text NOT NULL,
    treatment_type text NOT NULL, treatment_type_id text, date text NOT NULL,
    start_time text NOT NULL, end_time text NOT NULL, status text NOT NULL, notes text,
    created_at text NOT NULL DEFAULT (datetime('now')))`);

  const count = async () => (await db.select().from(appointments)).length;
  const rule = (id: string, dow: number | null, date: string | null, s: string, e: string, type: string) =>
    db.insert(availability).values({ id, professionalId: 'pro1', dayOfWeek: dow, specificDate: date,
      startTime: s, endTime: e, isAvailable: type !== 'blocked', type: type as 'regular', label: null });

  // Regular hours 09:00-12:00 every weekday of the week
  for (let dow = 0; dow < 7; dow++) await rule(`r${dow}`, dow, null, '09:00', '12:00', 'regular');

  const fullDay = localDate(10);
  const partial = localDate(11);
  const okDay = localDate(12);
  const breakDay = localDate(13);
  const tooFar = localDate(61);
  await rule('b1', null, fullDay, '00:00', '23:59', 'blocked');
  await rule('b2', null, partial, '10:00', '11:00', 'blocked');
  await rule('k1', null, breakDay, '10:00', '10:30', 'break');

  const body = (date: string, startTime: string, endTime: string) => ({
    patientId: 'pat1', professionalId: 'pro1', treatmentType: 'Masaje', date, startTime, endTime,
  });

  console.log('\ntimeStringSchema (D2)');
  assert(!timeStringSchema.safeParse('25:00').success, '25:00 rejected');
  assert(!timeStringSchema.safeParse('24:00').success, '24:00 rejected');
  assert(!timeStringSchema.safeParse('12:60').success, '12:60 rejected');
  assert(!timeStringSchema.safeParse('9:00').success, '9:00 rejected');
  assert(timeStringSchema.safeParse('00:00').success, '00:00 accepted');
  assert(timeStringSchema.safeParse('23:59').success, '23:59 accepted');

  console.log('\nvalidation via API (D2)');
  let res = await createAppointment(patient, body(okDay, '09:00', '25:00'), db);
  let json = await res.json();
  assert(res.status === 400 && json.error === 'Formato HH:mm', '25:00 → 400 "Formato HH:mm"');
  res = await createAppointment(patient, body(okDay, '24:00', '23:59'), db);
  assert(res.status === 400, '24:00 → 400');
  assert((await count()) === 0, 'no rows created by invalid times');

  console.log('\nblocked full day (D1)');
  res = await createAppointment(patient, body(fullDay, '09:00', '09:30'), db);
  json = await res.json();
  assert(res.status === 409 && json.error === 'El horario seleccionado no está disponible.', 'full-day block → 409 + message');
  assert((await count()) === 0, 'no row created');

  console.log('\npartial block / break / outside rules (D1)');
  res = await createAppointment(patient, body(partial, '10:00', '10:30'), db);
  json = await res.json();
  assert(res.status === 409 && json.error === 'El horario seleccionado no está disponible.', 'inside partial block → 409');
  res = await createAppointment(patient, body(breakDay, '10:00', '10:30'), db);
  assert(res.status === 409, 'inside break → 409');
  res = await createAppointment(patient, body(okDay, '15:00', '15:30'), db);
  assert(res.status === 409, 'outside regular hours → 409');
  res = await createAppointment(patient, body(okDay, '09:10', '09:40'), db);
  assert(res.status === 409, 'off-grid start → 409');
  assert((await count()) === 0, 'no rows created by rejected requests');

  console.log('\nend must fit inside regular hours (B1)');
  res = await createAppointment(patient, body(okDay, '11:00', '12:30'), db);
  json = await res.json();
  assert(res.status === 409 && json.error === 'El horario seleccionado no está disponible.', 'non-last slot ending past regular hours → 409 + message');
  res = await createAppointment(patient, body(breakDay, '09:30', '10:30'), db);
  assert(res.status === 409, 'interval spanning a break → 409');
  res = await createAppointment(patient, body(partial, '09:30', '10:30'), db);
  assert(res.status === 409, 'interval running into a partial block → 409');
  assert((await count()) === 0, 'no rows created by B1 rejections');

  console.log('\nnon-existent calendar dates (B2)');
  for (const bad of ['2026-12-32', '2026-13-01', '2026-02-30', '2099-13-01']) {
    res = await createAppointment(patient, body(bad, '09:00', '09:30'), db);
    json = await res.json();
    assert(res.status === 400 && typeof json.error === 'string', bad + ' → 400');
  }
  assert((await count()) === 0, 'no rows created by invalid dates');

  console.log('\nbooking window (existing validator)');
  res = await createAppointment(patient, body(tooFar, '09:00', '09:30'), db);
  assert(res.status === 400 && (await count()) === 0, 'beyond 60 days → 400, no row');

  console.log('\nvalid slot');
  res = await createAppointment(patient, body(partial, '09:00', '09:30'), db);
  json = await res.json();
  assert(res.status === 201 && json.appointment.status === 'pending' && json.appointment.startTime === '09:00', 'valid slot before partial block → 201 pending');
  assert((await count()) === 1, 'one row created');
  res = await createAppointment(patient, body(partial, '09:00', '09:30'), db);
  assert(res.status === 409 && (await res.json()).error === 'El horario seleccionado coincide con una reserva existente.', 'double booking → 409 existing message');
  res = await createAppointment(patient, body(okDay, '11:30', '12:00'), db);
  assert(res.status === 201, 'last slot of regular hours → 201');
  assert((await count()) === 2, 'two rows');

  console.log('\nprofessional unaffected');
  res = await createAppointment(pro, { ...body(fullDay, '09:00', '09:30'), patientId: 'pat1' }, db);
  assert(res.status === 201 && (await res.json()).appointment.status === 'confirmed', 'professional can still book on own blocked day (confirmed)');

  console.log('\nminimum 1h lead time (clinic timezone)');
  // okDay 09:30 in Buenos Aires (UTC-3) = 12:30Z
  const fixedNow = new Date(`${okDay}T12:30:00Z`);
  const before = await count();
  res = await createAppointment(patient, body(okDay, '09:00', '09:30'), db, fixedNow);
  json = await res.json();
  assert(res.status === 400 && json.error === 'Los turnos deben reservarse con al menos 1 hora de anticipación', 'patient past slot today → 400 + message');
  res = await createAppointment(patient, body(okDay, '10:00', '10:30'), db, fixedNow);
  assert(res.status === 400, 'patient now+30min → 400');
  res = await createAppointment(patient, body(okDay, '10:00', '10:30'), db, new Date(`${okDay}T12:59:00Z`));
  assert(res.status === 400, 'patient now+59min (10:00 vs 09:59) → 400');
  assert((await count()) === before, 'no rows created by lead-time rejections');
  res = await createAppointment(pro, { ...body(localDate(14), '09:00', '09:30'), patientId: 'pat1' }, db, new Date(`${localDate(14)}T12:30:00Z`));
  assert(res.status === 201 && (await res.json()).appointment.status === 'confirmed', 'professional can still book a past slot');
  assert((await count()) === before + 1, 'professional row created');

  console.log('\nauth preserved');
  res = await createAppointment(null, body(okDay, '09:00', '09:30'), db);
  assert(res.status === 401, 'no session → 401');

  console.log('\nGET list: patient phone only for the professional');
  await db.insert(users).values({ id: 'pat1', email: 'pat1@t.com', passwordHash: 'x', name: 'Ana Pérez', phone: '011 15 5555-0000', role: 'patient' });
  await db.insert(users).values({ id: 'pat2', email: 'pat2@t.com', passwordHash: 'x', name: 'Otra', phone: '2473999999', role: 'patient' });
  await db.insert(appointments).values({ id: 'other1', patientId: 'pat2', professionalId: 'pro1', treatmentType: 'X', date: localDate(20), startTime: '09:00', endTime: '09:30', status: 'confirmed' });
  const qs = (s = '') => new URLSearchParams(s);
  res = await listAppointments(pro, qs(), db);
  json = await res.json();
  const proRows = json.appointments as Array<Record<string, unknown>>;
  const anaRow = proRows.find((r) => r.patientId === 'pat1');
  const otherRow = proRows.find((r) => r.patientId === 'pat2');
  assert(res.status === 200 && anaRow?.patientPhone === '011 15 5555-0000' && otherRow?.patientPhone === '2473999999', 'professional GET includes patientPhone');
  assert(anaRow?.patientName === 'Ana Pérez' && anaRow?.status !== undefined && 'notes' in (anaRow ?? {}), 'professional rows keep existing fields');
  res = await listAppointments(pro, qs('status=confirmed'), db);
  assert((await res.json()).appointments.every((r: Record<string, unknown>) => r.status === 'confirmed' && 'patientPhone' in r), 'professional status filter still works with phone');
  res = await listAppointments(patient, qs(), db);
  json = await res.json();
  const patRows = json.appointments as Array<Record<string, unknown>>;
  assert(patRows.length > 0 && patRows.every((r) => r.patientId === 'pat1'), 'patient GET only own appointments');
  assert(patRows.every((r) => !('patientPhone' in r)) && !JSON.stringify(json).includes('5555-0000') && !JSON.stringify(json).includes('2473999999'), 'patient GET exposes no phone');
  assert(patRows.every((r) => typeof r.professionalName === 'string'), 'patient rows keep professionalName');
  res = await listAppointments(null, qs(), db);
  assert(res.status === 401, 'GET without session → 401');
  res = await listAppointments(pro, qs('startDate=bad'), db);
  assert(res.status === 400, 'GET invalid query → 400');

  console.log('\ndateStringSchema (B2)');
  const { dateStringSchema } = await import('@/lib/api/validators/common');
  for (const bad of ['2026-02-30', '2026-12-32', '2026-13-01', '2026-00-10', '2026-01-00', '2027-02-29'])
    assert(!dateStringSchema.safeParse(bad).success, bad + ' rejected');
  assert(dateStringSchema.safeParse('2028-02-29').success, '2028-02-29 accepted');
  assert(dateStringSchema.optional().safeParse(undefined).success, 'optional() still works');

  console.log('\ncheckBookable (reschedule guard)');
  const q = (date: string, s: string, e: string, ex?: string) =>
    checkBookable(db, { professionalId: 'pro1', date, startTime: s, endTime: e, excludeAppointmentId: ex });
  assert((await q(fullDay, '09:00', '09:30')) === 'El horario seleccionado no está disponible.', 'full-day block → message');
  assert((await q(partial, '10:30', '11:00')) !== null, 'partial block → message');
  assert((await q(okDay, '10:00', '10:30')) === null, 'free slot → null');
  assert((await q(okDay, '11:00', '12:30')) !== null, 'PATCH-equivalent: non-last slot ending past regular hours → message');
  assert((await q(breakDay, '11:30', '12:30')) === null, 'last slot of tramo may run past closing → null');
  assert((await q(okDay, '09:00', '10:00')) === null, 'one-hour interval inside regular hours → null');
  assert((await q('2026-12-32', '09:00', '09:30')) !== null, 'non-existent date → message');
  assert((await q('2099-13-01', '09:00', '09:30')) !== null, '2099-13-01 → message');
  const [own] = await db.select().from(appointments).where((await import('drizzle-orm')).eq(appointments.date, okDay));
  assert((await q(okDay, own.startTime, own.endTime, own.id)) === null, 'own slot excluded when rescheduling');
}

main()
  .catch((e) => { console.error(e); failed++; })
  .finally(() => {
    try { rmSync(dir, { recursive: true, force: true }); }
    catch { console.warn(`  (temp dir kept, file locked on Windows: ${dir})`); }
    console.log(`\n  ${passed}/${passed + failed} passed, ${failed} failed`);
    process.exit(failed > 0 ? 1 : 0);
  });
