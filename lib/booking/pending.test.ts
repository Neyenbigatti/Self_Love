/**
 * Pending-booking redirect storage. Run with: npx tsx lib/booking/pending.test.ts
 */
import { assert, finish } from '@/lib/security/test-setup';

function memStorage(initial: Record<string, string> = {}) {
  const m = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); },
    raw: m,
  };
}

async function main() {
  const { savePendingRedirect, consumePendingRedirect, PENDING_REDIRECT_KEY, PENDING_REDIRECT_TTL_MS } =
    await import('./pending');
  const now = 1_800_000_000_000;
  const book = '/patient/book?treatmentId=abc&date=2027-01-04&time=09%3A00';

  assert(PENDING_REDIRECT_TTL_MS === 24 * 60 * 60 * 1000, 'TTL is 24h');

  let s = memStorage();
  assert(savePendingRedirect(s, book, now) === true, 'valid redirect saved');
  assert(consumePendingRedirect(s, 'patient', now + 1000) === book, 'consumed for patient');
  assert(s.getItem(PENDING_REDIRECT_KEY) === null, 'cleared after consume');
  assert(consumePendingRedirect(s, 'patient', now + 2000) === null, 'second consume → null (once)');

  s = memStorage();
  savePendingRedirect(s, book, now);
  assert(consumePendingRedirect(s, 'patient', now + PENDING_REDIRECT_TTL_MS - 1) === book, 'valid just before expiry');
  s = memStorage();
  savePendingRedirect(s, book, now);
  assert(consumePendingRedirect(s, 'patient', now + PENDING_REDIRECT_TTL_MS) === null, 'expired at TTL');
  assert(s.getItem(PENDING_REDIRECT_KEY) === null, 'expired entry removed');

  s = memStorage();
  assert(savePendingRedirect(s, 'https://evil.com', now) === false, 'unsafe redirect not saved');
  assert(savePendingRedirect(s, '//evil.com', now) === false, 'protocol-relative not saved');
  assert(savePendingRedirect(s, '/dashboard', now) === false, 'non-patient path not saved');
  assert(savePendingRedirect(s, null, now) === false, 'null not saved');
  assert(s.raw.size === 0, 'nothing stored for rejected values');

  // Tampered storage content
  for (const raw of [
    'garbage', '{}', 'null', '[]', '"/patient"',
    JSON.stringify({ redirect: 'https://evil.com', expiresAt: now + 5000 }),
    JSON.stringify({ redirect: '//evil.com', expiresAt: now + 5000 }),
    JSON.stringify({ redirect: book }),
    JSON.stringify({ redirect: book, expiresAt: 'soon' }),
    JSON.stringify({ redirect: 5, expiresAt: now + 5000 }),
  ]) {
    const t = memStorage({ [PENDING_REDIRECT_KEY]: raw });
    assert(consumePendingRedirect(t, 'patient', now) === null, `tampered → null: ${raw.slice(0, 40)}`);
    assert(t.getItem(PENDING_REDIRECT_KEY) === null, `tampered entry cleared: ${raw.slice(0, 40)}`);
  }

  // Role mismatch at consume time
  s = memStorage();
  savePendingRedirect(s, book, now);
  assert(consumePendingRedirect(s, 'professional', now) === null, 'professional never gets patient path');
  assert(s.getItem(PENDING_REDIRECT_KEY) === null, 'cleared even on role mismatch');

  // Storage failures never throw
  const broken = {
    getItem: () => { throw new Error('denied'); },
    setItem: () => { throw new Error('quota'); },
    removeItem: () => { throw new Error('denied'); },
  };
  assert(savePendingRedirect(broken, book, now) === false, 'save swallows storage errors');
  assert(consumePendingRedirect(broken, 'patient', now) === null, 'consume swallows storage errors');
  assert(consumePendingRedirect(null, 'patient', now) === null, 'no storage → null');
  assert(savePendingRedirect(null, book, now) === false, 'no storage → false');
  finish();
}
main();
