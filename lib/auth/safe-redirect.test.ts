/**
 * Open-redirect guard. Run with: npx tsx lib/auth/safe-redirect.test.ts
 */
import { assert, finish } from '@/lib/security/test-setup';

async function main() {
  const { safeRedirectPath, resolveRedirect, defaultHome } = await import('./safe-redirect');

  assert(defaultHome('patient') === '/patient', 'patient home');
  assert(defaultHome('professional') === '/dashboard', 'professional home');

  const book = '/patient/book?treatmentId=abc&date=2027-01-04&time=09%3A00';
  assert(safeRedirectPath(book, 'patient') === book, 'booking path kept intact for patient');
  assert(resolveRedirect(book, 'patient') === book, 'resolve keeps booking path');
  assert(safeRedirectPath('/patient', 'patient') === '/patient', '/patient ok');
  assert(safeRedirectPath('/patient/appointments#x', 'patient') === '/patient/appointments#x', 'hash kept');
  assert(safeRedirectPath('/dashboard', 'professional') === '/dashboard', '/dashboard ok');
  assert(safeRedirectPath('/dashboard/patients?q=a', 'professional') === '/dashboard/patients?q=a', 'dashboard sub path + query');

  // Wrong role → default home
  assert(resolveRedirect('/dashboard', 'patient') === '/patient', 'patient cannot be sent to /dashboard');
  assert(resolveRedirect(book, 'professional') === '/dashboard', 'professional cannot be sent to /patient/book');
  assert(safeRedirectPath('/dashboard', 'patient') === null, 'wrong role → null');

  // Prefix lookalikes
  assert(safeRedirectPath('/patients', 'patient') === null, '/patients is not /patient');
  assert(safeRedirectPath('/patient-evil', 'patient') === null, '/patient-evil rejected');
  assert(safeRedirectPath('/dashboardx', 'professional') === null, '/dashboardx rejected');
  assert(safeRedirectPath('/login', 'patient') === null, '/login not an allowed target');
  assert(safeRedirectPath('/', 'patient') === null, '/ not an allowed target');

  // Open-redirect attempts
  const bad = [
    'https://evil.com', 'http://evil.com/patient', '//evil.com', '//evil.com/patient', '/\\evil.com',
    '\\\\evil.com', '/patient\\..\\evil', '/\\/evil.com', 'javascript:alert(1)', 'JaVaScRiPt:alert(1)',
    '/javascript:alert(1)', 'data:text/html,x', 'patient/book', '', ' /patient', '/patient\n', '/patient\r\nSet-Cookie: a=b',
    '/pat\tient', '/patient\u0000', '/\u0009/evil.com', '\t//evil.com', '/%2F/evil.com', '/%2Fevil.com', '/%5Cevil.com',
    '%2F%2Fevil.com', '%2Fpatient', '/patient%0d%0a', '/patient%00', '/patient/%', 'http:/evil.com', '/patient/../login',
    '/patient/..%2f..%2flogin', '/patient/%2e%2e/login', '/patient/%252e%252e', 'https:\\\\evil.com',
  ];
  for (const b of bad) {
    assert(safeRedirectPath(b, 'patient') === null, `rejected for patient: ${JSON.stringify(b)}`);
    assert(resolveRedirect(b, 'patient') === '/patient', `falls back home: ${JSON.stringify(b)}`);
  }
  assert(safeRedirectPath('//evil.com/dashboard', 'professional') === null, 'protocol-relative rejected for professional');
  assert(resolveRedirect('https://evil.com/dashboard', 'professional') === '/dashboard', 'absolute URL → /dashboard');

  // Non-string / missing / oversized
  assert(safeRedirectPath(null, 'patient') === null, 'null');
  assert(safeRedirectPath(undefined, 'patient') === null, 'undefined');
  assert(safeRedirectPath(['/patient'] as unknown as string, 'patient') === null, 'array');
  assert(resolveRedirect(null, 'professional') === '/dashboard', 'no param → home');
  assert(safeRedirectPath('/patient/' + 'a'.repeat(3000), 'patient') === null, 'oversized rejected');
  assert(safeRedirectPath('/patient', 'admin' as never) === null, 'unknown role rejected');
  assert(resolveRedirect('/patient', 'admin' as never) === '/', 'unknown role home is /');

  // Output is always same-origin relative
  for (const ok of [book, '/patient', '/patient/x?next=https://evil.com']) {
    const r = safeRedirectPath(ok, 'patient')!;
    assert(r.startsWith('/') && !r.startsWith('//') && !r.includes('\\'), `relative output: ${r}`);
  }
  finish();
}
main();
