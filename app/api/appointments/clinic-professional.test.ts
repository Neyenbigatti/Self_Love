export {};
/**
 * POST /api/appointments (core): patients never choose the professional.
 * Temp DB with real migrations. Run with: npx tsx app/api/appointments/clinic-professional.test.ts
 */
import { assert, finish } from '@/lib/security/test-setup';
import { join } from 'path';

function localDate(offsetDays: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

async function main() {
  const { db } = await import('@/lib/db');
  const { users, availability, appointments } = await import('@/lib/db/schema');
  const { migrate } = await import('drizzle-orm/libsql/migrator');
  const { createAppointment } = await import('./core');
  await migrate(db, { migrationsFolder: join(process.cwd(), 'lib/db/migrations') });

  const mk = (id: string, role: 'patient' | 'professional') =>
    ({ id, email: `${id}@t.com`, passwordHash: 'x', name: id, role, emailVerified: true });
  await db.insert(users).values([mk('pro', 'professional'), mk('pat', 'patient'), mk('pat2', 'patient')]);
  for (const owner of ['pro', 'pat2']) {
    for (let dow = 0; dow < 7; dow++) {
      await db.insert(availability).values({
        id: `${owner}-${dow}`, professionalId: owner, dayOfWeek: dow, specificDate: null,
        startTime: '09:00', endTime: '12:00', isAvailable: true, type: 'regular', label: null,
      });
    }
  }

  const patient = { id: 'pat', role: 'patient' } as never;
  const pro = { id: 'pro', role: 'professional' } as never;
  const date = localDate(3);
  const body = (extra: Record<string, unknown>, start = '09:00', end = '09:30') =>
    ({ patientId: 'pat', treatmentType: 'Masaje', date, startTime: start, endTime: end, ...extra });
  const rows = () => db.select().from(appointments);

  console.log('\npatient without professionalId');
  let res = await createAppointment(patient, body({}), db);
  let json = await res.json();
  assert(res.status === 201 && json.appointment.professionalId === 'pro' && json.appointment.status === 'pending',
    'no professionalId → 201 pending for the clinic professional');

  console.log('\npatient sends another user\'s id');
  res = await createAppointment(patient, body({ professionalId: 'pat2' }, '10:00', '10:30'), db);
  json = await res.json();
  assert(res.status === 201 && json.appointment.professionalId === 'pro', 'pat2 id ignored → created for clinic professional');
  res = await createAppointment(patient, body({ professionalId: 'ghost' }, '10:30', '11:00'), db);
  json = await res.json();
  assert(res.status === 201 && json.appointment.professionalId === 'pro', 'nonexistent id ignored → created for clinic professional');
  const all = await rows();
  assert(all.length === 3 && all.every((a) => a.professionalId === 'pro'), 'no row stored for any other id');

  console.log('\nclinic professional resolved for conflict checks');
  res = await createAppointment(patient, body({ professionalId: 'pat2' }), db);
  assert(res.status === 409 && (await rows()).length === 3, 'same slot with other id → 409 (checked against clinic professional), no new row');

  console.log('\nprofessional unchanged');
  res = await createAppointment(pro, { ...body({}, '11:00', '11:30') }, db);
  json = await res.json();
  assert(res.status === 201 && json.appointment.professionalId === 'pro' && json.appointment.status === 'confirmed',
    'professional books as self, confirmed');

  console.log('\npatientId guard preserved');
  res = await createAppointment(patient, body({ patientId: 'pat2' }, '11:30', '12:00'), db);
  assert(res.status === 400 && (await rows()).length === 4, 'patient cannot book for someone else → 400');

  console.log('\nno professional configured');
  await db.delete(appointments);
  const { eq } = await import('drizzle-orm');
  await db.update(users).set({ role: 'patient' }).where(eq(users.id, 'pro'));
  res = await createAppointment(patient, body({}), db);
  json = await res.json();
  assert(res.status === 503 && typeof json.error === 'string' && (await rows()).length === 0, 'no professional → 503 Spanish error, no row');
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => finish());
