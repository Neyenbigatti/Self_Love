export {};
/**
 * PATCH /api/appointments/[id] tests against a TEMP DB (real migrations).
 * Run with: npx tsx "app/api/appointments/[id]/route.test.ts"
 */
import { assert, finish } from '@/lib/security/test-setup';
import { join } from 'path';
import Module from 'module';

let currentCookie: string | null = null;
const nextHeadersPath = require.resolve('next/headers');
const stub = new Module(nextHeadersPath);
stub.filename = nextHeadersPath;
stub.loaded = true;
stub.exports = {
  cookies: async () => ({
    get: (n: string) => (n === 'session' && currentCookie ? { value: currentCookie } : undefined),
  }),
};
require.cache[nextHeadersPath] = stub;

async function main() {
  const { db } = await import('@/lib/db');
  const { users, appointments } = await import('@/lib/db/schema');
  const { eq } = await import('drizzle-orm');
  const { migrate } = await import('drizzle-orm/libsql/migrator');
  const { createToken } = await import('@/lib/auth');
  const { clinicNow } = await import('@/lib/availability/now');
  const { PATCH } = await import('./route');
  await migrate(db, { migrationsFolder: join(process.cwd(), 'lib/db/migrations') });

  for (const [id, role] of [['pro', 'professional'], ['pat', 'patient']] as const) {
    await db.insert(users).values({ id, email: `${id}@t.com`, passwordHash: 'x', name: id, role, emailVerified: true });
  }
  const as = async (id: 'pro' | 'pat') => {
    currentCookie = await createToken({ sub: id, role: id === 'pro' ? 'professional' : 'patient', sessionVersion: 0 });
  };
  const origError = console.error;
  console.error = () => {};

  let n = 0;
  const make = async (status: 'pending' | 'confirmed' = 'pending') => {
    n++;
    const id = `ap${n}`;
    await db.insert(appointments).values({
      id, patientId: 'pat', professionalId: 'pro', treatmentType: 'T', date: '2030-01-01',
      startTime: `${String(8 + n).padStart(2, '0')}:00`, endTime: `${String(8 + n).padStart(2, '0')}:30`,
      status, notes: 'orig',
    });
    return id;
  };
  const row = async (id: string) => (await db.select().from(appointments).where(eq(appointments.id, id)))[0];
  const patchRaw = (id: string, raw: string) =>
    PATCH(
      new Request(`http://localhost/api/appointments/${id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: raw,
      }),
      { params: Promise.resolve({ id }) },
    );
  const patch = (id: string, body: unknown) => patchRaw(id, JSON.stringify(body));
  const EMPTY = 'No hay cambios para aplicar';

  // S1
  for (const who of ['pro', 'pat'] as const) {
    await as(who);
    for (const body of [{}, { foo: 1 }, { notes: undefined }]) {
      console.log(`\n${who} empty body ${JSON.stringify(body)}`);
      const id = await make();
      const before = await row(id);
      const res = await patch(id, body);
      assert(res.status === 400, `→ 400 (got ${res.status})`);
      assert((await res.json()).error === EMPTY, 'message');
      assert(JSON.stringify(await row(id)) === JSON.stringify(before), 'row unchanged');
    }
  }

  await as('pro');
  console.log('\nempty body for missing appointment → 400 (checked before DB fetch)');
  {
    const res = await patch('nope', {});
    assert(res.status === 400, `→ 400 (got ${res.status})`);
  }

  console.log('\nmalformed JSON');
  {
    const id = await make();
    const res = await patchRaw(id, '{oops');
    assert(res.status === 400 && (await res.json()).error === 'JSON inválido', 'JSON inválido');
  }

  console.log('\nnormal updates still work');
  {
    const id = await make();
    const res = await patch(id, { notes: 'nuevo' });
    assert(res.status === 200, `notes → 200 (got ${res.status})`);
    const body = await res.json();
    assert(body.appointment?.notes === 'nuevo', 'body { appointment } with new notes');
    assert((await row(id)).notes === 'nuevo', 'row updated');
    const res2 = await patch(id, { status: 'confirmed' });
    assert(res2.status === 200 && (await row(id)).status === 'confirmed', 'status → confirmed');
    const res3 = await patch('nope', { notes: 'x' });
    assert(res3.status === 404, 'missing appointment with valid body → 404');
  }

  // Lead time (patient reschedule)
  console.log('\npatient lead time');
  {
    await as('pat');
    const soon = clinicNow(new Date(Date.now() + 30 * 60000));
    const id = await make();
    const before = await row(id);
    const res = await patch(id, { date: soon.today, startTime: soon.time });
    assert(res.status === 400, `reschedule within 1h → 400 (got ${res.status})`);
    assert(
      (await res.json()).error === 'Los turnos deben reservarse con al menos 1 hora de anticipación',
      'lead-time message',
    );
    assert(JSON.stringify(await row(id)) === JSON.stringify(before), 'row unchanged');

    const id2 = await make();
    await db.update(appointments).set({ date: soon.today, startTime: soon.time, endTime: soon.time }).where(eq(appointments.id, id2));
    const res2 = await patch(id2, { status: 'cancelled' });
    assert(res2.status === 200, `cancel near appointment → 200 (got ${res2.status})`);
    assert((await row(id2)).status === 'cancelled', 'cancelled');
  }

  // S2: conditional update seam
  console.log('\nconditional update (S2)');
  {
    const { updateAppointmentIfStatus } = await import('./guarded-update');
    const id = await make('pending');
    // Another actor cancels between the route's read and write.
    await db.update(appointments).set({ status: 'cancelled' }).where(eq(appointments.id, id));
    const r = await updateAppointmentIfStatus(id, 'pending', { status: 'confirmed', notes: 'zzz' });
    assert(r === null, 'returns null when status changed');
    const after = await row(id);
    assert(after.status === 'cancelled' && after.notes === 'orig', 'row unchanged');

    const id2 = await make('pending');
    const ok = await updateAppointmentIfStatus(id2, 'pending', { status: 'confirmed' });
    assert(ok?.status === 'confirmed', 'applies when status matches');
  }

  console.error = origError;
  finish();
}
main().catch((e) => { console.error(e); process.exit(1); });
