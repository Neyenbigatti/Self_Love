/**
 * Landing data tests (temp DB). Run with: npx tsx lib/landing/landing.test.ts
 */
import { assert, finish } from '@/lib/security/test-setup';

async function main() {
  const { formatPriceArs, priceLabel, formatDuration } = await import('./format');
  const { getPublicTreatments } = await import('./catalog');
  const { db } = await import('@/lib/db');

  // ── format ──
  assert(formatPriceArs(2800000) === '$28.000', `ARS whole: ${formatPriceArs(2800000)}`);
  assert(formatPriceArs(1050) === '$10,50', `ARS cents: ${formatPriceArs(1050)}`);
  assert(formatPriceArs(null) === null && formatPriceArs(0) === null && formatPriceArs(-5) === null, 'null/0/neg => null');
  assert(priceLabel(null) === 'Consultar' && priceLabel(0) === 'Consultar', 'Consultar fallback');
  assert(priceLabel(1000000) === '$10.000', 'priceLabel formatted');
  assert(formatDuration(45) === '45 min', 'duration min');
  assert(formatDuration(60) === '1 h', 'duration 1 h');
  assert(formatDuration(90) === '1 h 30 min', 'duration 1 h 30');

  // ── catalog ──
  await db.run(`CREATE TABLE users (id text PRIMARY KEY NOT NULL, email text NOT NULL UNIQUE, password_hash text NOT NULL,
    name text NOT NULL, phone text, role text NOT NULL, avatar text, date_of_birth text, gender text, address text, notes text,
    title text, clinic_name text, email_verified integer NOT NULL DEFAULT 0, email_verified_at text,
    session_version integer NOT NULL DEFAULT 0, created_at text NOT NULL DEFAULT (datetime('now')))`);
  await db.run(`CREATE TABLE treatment_types (id text PRIMARY KEY NOT NULL, professional_id text NOT NULL REFERENCES users(id),
    name text NOT NULL, duration integer NOT NULL, description text, price integer, is_active integer NOT NULL DEFAULT 1,
    category text, sort_order integer)`);

  assert((await getPublicTreatments(db)).length === 0, 'no professional => empty list');

  await db.run(`INSERT INTO users (id,email,password_hash,name,role) VALUES ('p1','p@x.com','h','Lu','professional'),('u2','u@x.com','h','Pat','patient')`);
  await db.run(`INSERT INTO treatment_types (id,professional_id,name,duration,description,price,is_active,sort_order) VALUES
    ('t1','p1','Peeling',45,'Renueva',2200000,1,2),
    ('t2','p1','Limpieza',60,NULL,0,1,1),
    ('t3','p1','Oculto',30,'x',100,0,0),
    ('t4','p1','Sin precio',30,'  ',NULL,1,3)`);
  const list = await getPublicTreatments(db);
  assert(list.map((t) => t.id).join() === 't2,t1,t4', `active only, ordered: ${list.map((t) => t.id).join()}`);
  assert(list[0].priceCents === null && list[2].priceCents === null, '0/null price => null');
  assert(list[1].priceCents === 2200000 && list[1].durationMinutes === 45 && list[1].description === 'Renueva', 'fields mapped');
  assert(list[2].description === null, 'blank description => null');
  const keys = Object.keys(list[0]).sort().join();
  assert(keys === 'description,durationMinutes,id,name,priceCents', `only public fields: ${keys}`);
  finish();
}
main().catch((e) => { console.error(e); process.exit(1); });
