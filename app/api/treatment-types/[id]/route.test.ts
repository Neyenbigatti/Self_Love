export {};
/**
 * DELETE /api/treatment-types/[id] tests against a TEMP DB (real migrations).
 * Run with: npx tsx "app/api/treatment-types/[id]/route.test.ts"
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
  const { users, treatmentTypes, appointments } = await import('@/lib/db/schema');
  const { eq } = await import('drizzle-orm');
  const { migrate } = await import('drizzle-orm/libsql/migrator');
  const { createToken } = await import('@/lib/auth');
  const { DELETE, PATCH } = await import('./route');
  await migrate(db, { migrationsFolder: join(process.cwd(), 'lib/db/migrations') });

  for (const [id, role] of [['pro', 'professional'], ['pat', 'patient']] as const) {
    await db.insert(users).values({ id, email: `${id}@t.com`, passwordHash: 'x', name: id, role, emailVerified: true });
  }
  const as = async (id: 'pro' | 'pat' | null) => {
    currentCookie = id
      ? await createToken({ sub: id, role: id === 'pro' ? 'professional' : 'patient', sessionVersion: 0 })
      : null;
  };
  const origError = console.error;
  console.error = () => {};

  let n = 0;
  const make = async (statuses: Array<'pending' | 'confirmed' | 'cancelled' | 'completed'>) => {
    n++;
    const id = `tt${n}`;
    await db.insert(treatmentTypes).values({ id, professionalId: 'pro', name: `T${n}`, duration: 30, price: 1000 } as never);
    for (const [i, status] of statuses.entries()) {
      await db.insert(appointments).values({
        id: `${id}-a${i}`, patientId: 'pat', professionalId: 'pro', treatmentType: `T${n}`,
        treatmentTypeId: id, date: '2030-01-01', startTime: '10:00', endTime: '10:30', status,
      });
    }
    return id;
  };
  const del = (id: string) =>
    DELETE(new Request(`http://localhost/api/treatment-types/${id}`, { method: 'DELETE' }), {
      params: Promise.resolve({ id }),
    });
  const typeCount = async (id: string) => (await db.select().from(treatmentTypes).where(eq(treatmentTypes.id, id))).length;
  const apptCount = async (id: string) => (await db.select().from(appointments).where(eq(appointments.treatmentTypeId, id))).length;
  const MSG = 'Cannot delete treatment type: there are active appointments referencing it';

  console.log('\nauth');
  {
    const id = await make([]);
    await as(null);
    assert((await del(id)).status === 401, 'anonymous → 401');
    await as('pat');
    assert((await del(id)).status === 403, 'patient → 403');
    assert((await typeCount(id)) === 1, 'treatment unchanged after rejections');
  }

  await as('pro');

  console.log('\nno appointments');
  {
    const id = await make([]);
    const res = await del(id);
    assert(res.status === 200 && (await res.json()).success === true, 'deleted → 200');
    assert((await typeCount(id)) === 0, 'row gone');
  }

  console.log('\nonly cancelled');
  {
    const id = await make(['cancelled']);
    const res = await del(id);
    assert(res.status === 200, `deleted → 200 (got ${res.status})`);
    assert((await typeCount(id)) === 0, 'row gone');
    assert((await apptCount(id)) === 1, 'cancelled appointment kept (history)');
  }

  for (const st of ['pending', 'confirmed'] as const) {
    console.log(`\n${st} blocks`);
    const id = await make(['cancelled', st]);
    const res = await del(id);
    assert(res.status === 409, `${st} → 409 (got ${res.status})`);
    assert((await res.json()).error === MSG, `${st} message`);
    assert((await typeCount(id)) === 1, `${st}: treatment unchanged`);
    assert((await apptCount(id)) === 2, `${st}: appointments unchanged`);
  }

  console.log('\nonly completed (history kept, no FK)');
  {
    const id = await make(['completed', 'cancelled']);
    const res = await del(id);
    assert(res.status === 200, `deleted → 200 (got ${res.status})`);
    assert((await typeCount(id)) === 0, 'row gone');
    assert((await apptCount(id)) === 2, 'appointments kept with treatmentType name');
  }

  const patch = (id: string, body: unknown) =>
    PATCH(new Request(`http://localhost/api/treatment-types/${id}`, { method: 'PATCH', body: JSON.stringify(body) }), {
      params: Promise.resolve({ id }),
    });
  const nameOf = async (id: string) => (await db.select().from(treatmentTypes).where(eq(treatmentTypes.id, id)))[0]?.name;
  const RMSG = 'Cannot rename treatment type: there are active appointments referencing it';

  for (const sts of [['completed'], ['completed', 'cancelled']] as const) {
    console.log(`\nrename allowed with only ${sts.join('+')}`);
    const id = await make([...sts]);
    const res = await patch(id, { name: `Renamed ${id}` });
    assert(res.status === 200, `rename → 200 (got ${res.status})`);
    assert((await nameOf(id)) === `Renamed ${id}`, 'name changed');
  }

  for (const st of ['pending', 'confirmed'] as const) {
    console.log(`\nrename blocked by ${st}`);
    const id = await make(['completed', st]);
    const before = await nameOf(id);
    const res = await patch(id, { name: `Renamed ${id}` });
    assert(res.status === 409, `${st} → 409 (got ${res.status})`);
    assert((await res.json()).error === RMSG, `${st} message`);
    assert((await nameOf(id)) === before, `${st}: name unchanged`);
  }

  console.log('\nnon-rename edit with active appointment');
  {
    const id = await make(['pending']);
    const res = await patch(id, { duration: 45 });
    assert(res.status === 200, `duration edit → 200 (got ${res.status})`);
  }

  console.error = origError;
  finish();
}
main().catch((e) => { console.error(e); process.exit(1); });
