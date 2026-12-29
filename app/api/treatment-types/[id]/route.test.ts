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
  const MSG = 'No se puede eliminar el tratamiento: tiene turnos activos asociados';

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

  for (const sts of [['completed'], ['completed', 'cancelled']] as const) {
    console.log(`\nrename allowed with only ${sts.join('+')}`);
    const id = await make([...sts]);
    const res = await patch(id, { name: `Renamed ${id}` });
    assert(res.status === 200, `rename → 200 (got ${res.status})`);
    assert((await nameOf(id)) === `Renamed ${id}`, 'name changed');
  }

  console.log('\nnon-rename edit with active appointment');
  {
    const id = await make(['pending']);
    const res = await patch(id, { duration: 45 });
    assert(res.status === 200, `duration edit → 200 (got ${res.status})`);
  }

  // ── Rename syncs appointment copies of the name (S1-S4) ──────────────────
  const apptName = async (aid: string) =>
    (await db.select().from(appointments).where(eq(appointments.id, aid)))[0]?.treatmentType;
  const addAppt = (aid: string, name: string, typeId: string | null, status: 'pending' | 'confirmed' | 'cancelled' | 'completed') =>
    db.insert(appointments).values({
      id: aid, patientId: 'pat', professionalId: 'pro', treatmentType: name,
      treatmentTypeId: typeId, date: '2030-01-02', startTime: '11:00', endTime: '11:30', status,
    });

  console.log('\nS1/S3 rename updates linked completed+cancelled only those');
  {
    const id = await make(['completed', 'cancelled']);
    const other = await make(['completed']);
    await addAppt('legacy1', `T${id.slice(2)}`, null, 'completed');
    const res = await patch(id, { name: 'Brand New' });
    assert(res.status === 200, `rename → 200 (got ${res.status})`);
    assert((await res.json()).treatmentType.name === 'Brand New', 'response has new name');
    assert((await apptName(`${id}-a0`)) === 'Brand New', 'completed appointment renamed');
    assert((await apptName(`${id}-a1`)) === 'Brand New', 'cancelled appointment renamed');
    assert((await apptName(`${other}-a0`)) === `T${other.slice(2)}`, 'other treatment appointment unchanged');
    assert((await apptName('legacy1')) === `T${id.slice(2)}`, 'legacy null-treatmentTypeId row unchanged');
  }

  console.log('\nS5/S1 rename with pending+confirmed appointments is allowed and syncs all statuses');
  {
    const id = await make(['pending', 'confirmed', 'completed', 'cancelled']);
    const res = await patch(id, { name: 'Renamed Active' });
    assert(res.status === 200, `→ 200 (got ${res.status})`);
    assert((await res.json()).treatmentType.name === 'Renamed Active', 'response has new name');
    assert((await nameOf(id)) === 'Renamed Active', 'treatment renamed');
    for (const i of [0, 1, 2, 3]) {
      assert((await apptName(`${id}-a${i}`)) === 'Renamed Active', `appointment a${i} renamed`);
    }
  }

  console.log('\nunique-name 409 unchanged');
  {
    const a = await make(['pending']);
    const b = await make(['pending']);
    const res = await patch(a, { name: `t${b.slice(2)}` });
    assert(res.status === 409, `→ 409 (got ${res.status})`);
    assert((await res.json()).error === 'Ya existe un tratamiento con este nombre', 'duplicate message');
    assert((await nameOf(a)) === `T${a.slice(2)}`, 'name unchanged');
    assert((await apptName(`${a}-a0`)) === `T${a.slice(2)}`, 'appointment unchanged');
  }

  console.log('\nS4 non-rename PATCH leaves appointments unchanged');
  {
    const id = await make(['completed']);
    const old = `T${id.slice(2)}`;
    const r1 = await patch(id, { duration: 50 });
    assert(r1.status === 200, `duration → 200 (got ${r1.status})`);
    assert((await apptName(`${id}-a0`)) === old, 'unchanged after other-field edit');
    await db.update(appointments).set({ treatmentType: 'Stale' }).where(eq(appointments.id, `${id}-a0`));
    const r2 = await patch(id, { name: old });
    assert(r2.status === 200, `same name → 200 (got ${r2.status})`);
    assert((await apptName(`${id}-a0`)) === 'Stale', 'unchanged after same-name PATCH');
  }

  console.log('\nS2 atomic: appointment update failure rolls back rename');
  {
    const { sql } = await import('drizzle-orm');
    const id = await make(['completed']);
    const old = `T${id.slice(2)}`;
    await db.run(sql`CREATE TRIGGER fail_appt_update BEFORE UPDATE ON appointments BEGIN SELECT RAISE(ABORT, 'boom'); END`);
    let status = 0;
    try { status = (await patch(id, { name: 'Should Rollback' })).status; }
    finally { await db.run(sql`DROP TRIGGER fail_appt_update`); }
    assert(status === 500, `→ 500 (got ${status})`);
    assert((await nameOf(id)) === old, 'treatment name rolled back');
    assert((await apptName(`${id}-a0`)) === old, 'appointment unchanged');
  }

  // ── Race: conflicting row appears after the pre-check passes ─────────────
  const DUP = 'Ya existe un tratamiento con este nombre';
  const origTransaction = db.transaction.bind(db);
  const raceTransaction = (mutate: () => Promise<unknown>) => {
    (db as any).transaction = async (...args: unknown[]) => {
      (db as any).transaction = origTransaction;
      await mutate();
      return (origTransaction as any)(...args);
    };
  };

  console.log('\nrace: PATCH rename loses to concurrent insert → 409, rolled back');
  {
    const id = await make(['pending', 'completed']);
    const old = `T${id.slice(2)}`;
    raceTransaction(async () => {
      await db.insert(treatmentTypes).values({ id: 'racer1', professionalId: 'pro', name: 'Raced Name', duration: 30 } as never);
    });
    const res = await patch(id, { name: 'Raced Name', duration: 99 });
    assert(res.status === 409, `→ 409 (got ${res.status})`);
    assert((await res.json()).error === DUP, 'duplicate message');
    assert((await nameOf(id)) === old, 'treatment name unchanged');
    const t = (await db.select().from(treatmentTypes).where(eq(treatmentTypes.id, id)))[0];
    assert(t.duration === 30, 'treatment duration unchanged');
    assert((await apptName(`${id}-a0`)) === old && (await apptName(`${id}-a1`)) === old, 'appointment names unchanged');
  }

  console.log('\nrace: non-unique DB error in PATCH still → 500');
  {
    const { sql } = await import('drizzle-orm');
    const id = await make([]);
    await db.run(sql`CREATE TRIGGER fail_tt_update BEFORE UPDATE ON treatment_types BEGIN SELECT RAISE(ABORT, 'boom'); END`);
    let status = 0;
    try { status = (await patch(id, { name: 'Other Name' })).status; }
    finally { await db.run(sql`DROP TRIGGER fail_tt_update`); }
    assert(status === 500, `→ 500 (got ${status})`);
  }

  console.log('\nS1 PATCH price null clears, 0/omitted/negative behave');
  {
    const priceOf = async (id: string) => (await db.select().from(treatmentTypes).where(eq(treatmentTypes.id, id)))[0]?.price;
    const id = await make([]);
    const keep = await patch(id, { duration: 40 });
    assert(keep.status === 200 && (await priceOf(id)) === 1000, 'omitted price keeps stored price');
    const neg = await patch(id, { price: -1 });
    assert(neg.status === 400 && (await priceOf(id)) === 1000, 'negative rejected, price unchanged');
    const res = await patch(id, { price: null });
    assert(res.status === 200, `null → 200 (got ${res.status})`);
    assert((await res.json()).treatmentType.price === null, 'response price null');
    assert((await priceOf(id)) === null, 'stored price cleared to null');
  }

  console.error = origError;
  finish();
}
main().catch((e) => { console.error(e); process.exit(1); });
