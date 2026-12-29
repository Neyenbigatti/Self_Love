export {};
/**
 * DELETE /api/patients/[id] tests against a TEMP DB (real migrations).
 * Run with: npx tsx "app/api/patients/[id]/route.test.ts"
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
  const s = await import('@/lib/db/schema');
  const { users, appointments, verificationTokens, clinicalNotes, explorations, explorationPhotos, medicalHistories } = s;
  const { eq } = await import('drizzle-orm');
  const { migrate } = await import('drizzle-orm/libsql/migrator');
  const { createToken } = await import('@/lib/auth');
  const { DELETE } = await import('./route');
  await migrate(db, { migrationsFolder: join(process.cwd(), 'lib/db/migrations') });

  for (const [id, role] of [['pro', 'professional'], ['pro2', 'professional'], ['pat', 'patient']] as const) {
    await db.insert(users).values({ id, email: `${id}@t.com`, passwordHash: 'x', name: id, role, emailVerified: true });
  }
  const as = async (id: 'pro' | 'pat' | null) => {
    currentCookie = id
      ? await createToken({ sub: id, role: id === 'pro' ? 'professional' : 'patient', sessionVersion: 0 })
      : null;
  };
  const origError = console.error;
  console.error = () => {};

  const STATUSES = ['pending', 'confirmed', 'cancelled', 'completed'] as const;
  let n = 0;
  const make = async () => {
    n++;
    const id = `p${n}`;
    await db.insert(users).values({ id, email: `${id}@x.com`, passwordHash: 'x', name: `Paciente ${n}`, role: 'patient', emailVerified: true });
    for (const [i, status] of STATUSES.entries()) {
      await db.insert(appointments).values({
        id: `${id}-a${i}`, patientId: id, professionalId: 'pro', treatmentType: 'T',
        date: '2030-01-01', startTime: `1${i}:00`, endTime: `1${i}:30`, status,
      });
    }
    for (const k of [0, 1]) {
      await db.insert(verificationTokens).values({
        id: `${id}-t${k}`, userId: id, type: 'password_reset', token: `${id}-tok${k}`, expiresAt: '2030-01-01',
      });
    }
    return id;
  };
  const del = (id: string) =>
    DELETE(new Request(`http://localhost/api/patients/${id}`, { method: 'DELETE' }), {
      params: Promise.resolve({ id }),
    });
  const counts = async (id: string) => ({
    user: (await db.select().from(users).where(eq(users.id, id))).length,
    appts: (await db.select().from(appointments).where(eq(appointments.patientId, id))).length,
    tokens: (await db.select().from(verificationTokens).where(eq(verificationTokens.userId, id))).length,
  });
  const FULL = { user: 1, appts: 4, tokens: 2 };
  const same = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b);
  const BLOCK_MSG = 'Solo se pueden eliminar pacientes sin historia clínica (notas, exploraciones o historial médico)';

  console.log('\nauth');
  {
    const id = await make();
    await as(null);
    let res = await del(id);
    assert(res.status === 401, `anonymous → 401 (got ${res.status})`);
    await as('pat');
    res = await del(id);
    assert(res.status === 403, `patient → 403 (got ${res.status})`);
    assert(same(await counts(id), FULL), 'nothing deleted after rejections');
  }

  await as('pro');

  console.log('\nsuccess with all statuses + tokens');
  {
    const id = await make();
    const res = await del(id);
    assert(res.status === 200 && (await res.json()).success === true, 'deleted → 200 {success:true}');
    assert(same(await counts(id), { user: 0, appts: 0, tokens: 0 }), 'user, appointments, tokens gone');
  }

  console.log('\nother patients untouched');
  {
    const a = await make();
    const b = await make();
    await del(a);
    assert(same(await counts(b), FULL), 'other patient intact');
  }

  console.log('\ntarget is a professional');
  {
    const res = await del('pro2');
    assert(res.status === 404, `professional target → 404 (got ${res.status})`);
    assert((await res.json()).error === 'Paciente no encontrado', 'message');
    assert((await db.select().from(users).where(eq(users.id, 'pro2'))).length === 1, 'professional kept');
  }

  console.log('\nunknown id');
  {
    const res = await del('nope');
    assert(res.status === 404, `unknown → 404 (got ${res.status})`);
    assert((await res.json()).error === 'Paciente no encontrado', 'message');
  }

  console.log('\nclinical history blocks');
  const blockers: Record<string, (id: string) => Promise<unknown>> = {
    'clinical note': (id) =>
      db.insert(clinicalNotes).values({ id: `${id}-n`, patientId: id, professionalId: 'pro', date: '2030-01-01', content: 'x' }),
    exploration: (id) =>
      db.insert(explorations).values({ id: `${id}-e`, patientId: id, professionalId: 'pro', date: '2030-01-01' }),
    'exploration with photo': async (id) => {
      await db.insert(explorations).values({ id: `${id}-e`, patientId: id, professionalId: 'pro', date: '2030-01-01' });
      await db.insert(explorationPhotos).values({ id: `${id}-ph`, explorationId: `${id}-e`, url: 'u', angle: 'front' });
    },
    'medical history': (id) => db.insert(medicalHistories).values({ id: `${id}-m`, patientId: id }),
  };
  for (const [label, add] of Object.entries(blockers)) {
    const id = await make();
    await add(id);
    const res = await del(id);
    assert(res.status === 409, `${label} → 409 (got ${res.status})`);
    assert((await res.json()).error === BLOCK_MSG, `${label}: message`);
    assert(same(await counts(id), FULL), `${label}: nothing deleted`);
  }

  console.error = origError;
  finish();
}

main().catch((e) => { console.error(e); process.exit(1); });
