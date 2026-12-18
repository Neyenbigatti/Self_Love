export {};
/**
 * getClinicProfessional: single professional resolution (temp DB, real migrations).
 * Run with: npx tsx lib/clinic/professional.test.ts
 */
import { assert, finish } from '@/lib/security/test-setup';
import { join } from 'path';

async function main() {
  const { db } = await import('@/lib/db');
  const { users } = await import('@/lib/db/schema');
  const { migrate } = await import('drizzle-orm/libsql/migrator');
  const { getClinicProfessional, clinicProfessionalMissing } = await import('./professional');
  await migrate(db, { migrationsFolder: join(process.cwd(), 'lib/db/migrations') });

  const mk = (id: string, role: 'patient' | 'professional', createdAt: string, title: string | null = null) =>
    ({ id, email: `${id}@t.com`, passwordHash: 'x', name: `Name ${id}`, role, title, emailVerified: true, createdAt });

  assert((await getClinicProfessional(db)) === null, 'no users → null');
  await db.insert(users).values(mk('pat', 'patient', '2020-01-01 00:00:00'));
  assert((await getClinicProfessional(db)) === null, 'only patients → null');

  await db.insert(users).values(mk('proB', 'professional', '2024-02-01 00:00:00', 'Dra.'));
  let pro = await getClinicProfessional(db);
  assert(pro?.id === 'proB' && pro.name === 'Name proB' && pro.title === 'Dra.', 'single professional → { id, name, title }');
  assert(!('passwordHash' in (pro as object)) && !('email' in (pro as object)), 'no sensitive fields exposed');

  await db.insert(users).values([
    mk('proC', 'professional', '2025-01-01 00:00:00'),
    mk('proA', 'professional', '2024-02-01 00:00:00'),
  ]);
  pro = await getClinicProfessional(db);
  assert(pro?.id === 'proA', 'several → oldest created_at, ties by id');

  const res = clinicProfessionalMissing();
  const json = await res.json();
  assert(res.status === 503 && typeof json.error === 'string' && json.error.length > 0, 'missing response is 503 with Spanish error');
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => finish());
