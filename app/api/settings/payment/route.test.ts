export {};
/**
 * Payment settings API tests against a TEMP DB (schema from real migrations).
 * Run with: npx tsx app/api/settings/payment/route.test.ts
 */
import { assert, finish } from '@/lib/security/test-setup';
import { join } from 'path';
import Module from 'module';

// getSession() reads next/headers cookies(), only available inside a request: stub it.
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
  const { users, settings } = await import('@/lib/db/schema');
  const { migrate } = await import('drizzle-orm/libsql/migrator');
  const { createToken } = await import('@/lib/auth');
  const { GET, PUT } = await import('./route');
  await migrate(db, { migrationsFolder: join(process.cwd(), 'lib/db/migrations') });

  for (const [id, role] of [['pro', 'professional'], ['pat', 'patient']] as const) {
    await db.insert(users).values({ id, email: `${id}@t.com`, passwordHash: 'x', name: id, role, emailVerified: true });
  }
  const as = async (id: 'pro' | 'pat' | null) => {
    currentCookie = id
      ? await createToken({ sub: id, role: id === 'pro' ? 'professional' : 'patient', sessionVersion: 0 })
      : null;
  };
  const put = (body: unknown, raw = false) =>
    PUT(new Request('http://localhost/api/settings/payment', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: raw ? (body as string) : JSON.stringify(body),
    }));
  const get = async () => (await GET()).json();
  const rows = async () => (await db.select().from(settings)).length;

  const DEFAULTS = {
    accounts: [
      { entity: 'Mercado Pago', holder: 'Lucía Belen Uncal', alias: 'lu.tec.cosmetologa' },
      { entity: 'Banco Provincia', holder: 'Lucía Belen Uncal', cbu: '0140318103654458996487' },
    ],
    whatsappNumber: '5492473560625',
  };
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

  console.log('\nauth');
  await as(null);
  assert((await GET()).status === 401, 'GET anonymous → 401');
  assert((await put(DEFAULTS)).status === 401, 'PUT anonymous → 401');

  console.log('\ndefault read');
  await as('pat');
  {
    const res = await GET();
    assert(res.status === 200, 'patient GET → 200');
    assert(same(await res.json(), DEFAULTS), 'defaults (both accounts, corrected alias, default number)');
  }
  await as('pro');
  assert(same(await get(), DEFAULTS), 'professional GET → defaults');

  console.log('\npatient cannot update');
  await as('pat');
  {
    const res = await put({ accounts: [{ entity: 'X', holder: 'Y', alias: 'abc.def' }], whatsappNumber: '5491112345678' });
    assert(res.status === 403, 'patient PUT → 403');
    assert((await rows()) === 0, 'nothing stored');
    assert(same(await get(), DEFAULTS), 'value unchanged');
  }

  console.log('\nprofessional update');
  await as('pro');
  const NEW = {
    accounts: [
      { entity: 'Ualá', holder: 'Lucía Belen Uncal', alias: 'lucia-nueva.01' },
      { entity: 'Banco Nación', holder: 'Lucía Uncal', alias: 'mi.alias.ok', cbu: '0110000000000000000001' },
    ],
    whatsappNumber: '5491112345678',
  };
  {
    const res = await put({
      accounts: [
        { entity: '  Ualá ', holder: ' Lucía Belen Uncal', alias: ' lucia-nueva.01 ', cbu: '' },
        { entity: 'Banco Nación', holder: 'Lucía Uncal', alias: 'mi.alias.ok', cbu: '0110000000000000000001' },
      ],
      whatsappNumber: '+54 911-1234-5678',
    });
    assert(res.status === 200, 'PUT → 200');
    assert(same(await res.json(), NEW), 'response is normalized (trimmed, empty cbu omitted, number digits only)');
    assert(same(await get(), NEW), 'GET reflects update');
    await as('pat');
    assert(same(await get(), NEW), 'patient sees update');
    await as('pro');
    assert((await rows()) === 2, 'two rows (accounts + whatsapp)');
    assert((await put(DEFAULTS)).status === 200 && same(await get(), DEFAULTS), 'second update (upsert) → defaults');
    assert((await rows()) === 2, 'still two rows');
    await put(NEW);
  }

  console.log('\ninvalid input leaves data unchanged');
  const origError = console.error; console.error = () => {};
  const acc = (over: Record<string, unknown>) => ({
    accounts: [{ entity: 'Banco', holder: 'Titular', alias: 'valido.alias', ...over }],
    whatsappNumber: '5491112345678',
  });
  const bad: [string, unknown, string][] = [
    ['missing entity', acc({ entity: undefined }), 'La entidad es obligatoria'],
    ['blank entity', acc({ entity: '   ' }), 'La entidad es obligatoria'],
    ['long entity', acc({ entity: 'x'.repeat(61) }), 'La entidad es demasiado larga'],
    ['blank holder', acc({ holder: ' ' }), 'El titular es obligatorio'],
    ['long holder', acc({ holder: 'x'.repeat(101) }), 'El titular es demasiado largo'],
    ['no alias nor cbu', acc({ alias: undefined }), 'Cada cuenta necesita un alias o un CBU/CVU'],
    ['blank alias nor cbu', acc({ alias: ' ', cbu: '' }), 'Cada cuenta necesita un alias o un CBU/CVU'],
    ['short cbu', acc({ alias: undefined, cbu: '123456789012345678901' }), 'El CBU/CVU debe tener exactamente 22 dígitos'],
    ['long cbu', acc({ alias: undefined, cbu: '12345678901234567890123' }), 'El CBU/CVU debe tener exactamente 22 dígitos'],
    ['non-digit cbu', acc({ alias: undefined, cbu: '01403181036544589964ab' }), 'El CBU/CVU debe tener exactamente 22 dígitos'],
    ['short alias', acc({ alias: 'ab.cd' }), 'El alias debe tener entre 6 y 20 caracteres'],
    ['long alias', acc({ alias: 'a'.repeat(21) }), 'El alias debe tener entre 6 y 20 caracteres'],
    ['alias bad chars', acc({ alias: 'alias con espacio' }), 'El alias solo puede tener letras, números, puntos y guiones'],
    ['alias underscore', acc({ alias: 'alias_raro' }), 'El alias solo puede tener letras, números, puntos y guiones'],
    ['empty accounts', { accounts: [], whatsappNumber: '5491112345678' }, 'Debe haber al menos una cuenta'],
    ['missing accounts', { whatsappNumber: '5491112345678' }, 'Debe haber al menos una cuenta'],
    ['too many accounts', { accounts: Array.from({ length: 11 }, () => ({ entity: 'B', holder: 'T', alias: 'valido.alias' })), whatsappNumber: '5491112345678' }, 'Hay demasiadas cuentas'],
    ['whatsapp letters', { ...NEW, whatsappNumber: '54911abc5678' }, 'El WhatsApp debe tener solo números (10 a 15 dígitos)'],
    ['whatsapp short', { ...NEW, whatsappNumber: '123456789' }, 'El WhatsApp debe tener solo números (10 a 15 dígitos)'],
    ['whatsapp long', { ...NEW, whatsappNumber: '1234567890123456' }, 'El WhatsApp debe tener solo números (10 a 15 dígitos)'],
    ['whatsapp missing', { accounts: NEW.accounts }, 'El WhatsApp debe tener solo números (10 a 15 dígitos)'],
    ['whatsapp number type', { ...NEW, whatsappNumber: 5491112345678 }, 'El WhatsApp debe tener solo números (10 a 15 dígitos)'],
  ];
  for (const [label, payload, msg] of bad) {
    const res = await put(payload);
    const json = await res.json();
    assert(res.status === 400, `${label} → 400 (got ${res.status})`);
    assert(String(json.error).includes(msg), `${label} message "${msg}" (got "${json.error}")`);
    assert(same(await get(), NEW), `${label}: stored data unchanged`);
  }
  {
    const res = await put('not json', true);
    assert(res.status === 400, 'malformed JSON → 400');
    assert((await res.json()).error === 'JSON inválido', 'malformed JSON message');
    assert(same(await get(), NEW), 'malformed JSON: unchanged');
  }

  console.log('\ncorrupted stored data falls back to defaults');
  {
    const { eq } = await import('drizzle-orm');
    await db.update(settings).set({ value: '{not json' }).where(eq(settings.key, 'payment_accounts'));
    await db.update(settings).set({ value: 'abc' }).where(eq(settings.key, 'whatsapp_number'));
    assert(same(await get(), DEFAULTS), 'corrupted JSON + number → defaults');
    await db.update(settings).set({ value: '[{"entity":"","holder":"x"}]' }).where(eq(settings.key, 'payment_accounts'));
    assert(same(await get(), DEFAULTS), 'schema-invalid accounts → defaults');
    await db.update(settings).set({ value: '[]' }).where(eq(settings.key, 'payment_accounts'));
    assert(same(await get(), DEFAULTS), 'empty stored list → defaults');
  }
  console.error = origError;
  finish();
}
main().catch((e) => { console.error(e); process.exit(1); });
