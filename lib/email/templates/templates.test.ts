/**
 * Tests for email templates (text alternatives + HTML unchanged).
 * Run with: npx tsx lib/email/templates/templates.test.ts
 */
import { createHash } from 'crypto';

Object.assign(process.env, {
  TURSO_DB_URL: 'x',
  JWT_SECRET: 'x'.repeat(32),
  RESEND_API_KEY: 'k',
  APP_URL: 'https://example.test',
});

let failed = 0;
function assert(cond: boolean, msg: string) {
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${msg}`);
  if (!cond) failed++;
}
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

async function main() {
  const v = await import('./verification');
  const p = await import('./password-reset');

  console.log('\nHTML unchanged (hash captured before the change)');
  assert(
    sha(v.verificationEmailHtml('Ana <b>', 'tok123')) ===
      'a565c56d4855ec2c101641c30e387baf2435831c08f9b0a27540500279c0aff7',
    'verificationEmailHtml byte-identical',
  );
  assert(
    sha(p.passwordResetHtml('tok456', 'Ana <b>')) ===
      'e1116feae0adec4a90fda1910fe92be373b1edcd8e17c79c0394175c791f45e8',
    'passwordResetHtml byte-identical',
  );

  console.log('\nverificationEmailText');
  {
    const t = v.verificationEmailText('Ana', 'tok123');
    const url = 'https://example.test/api/auth/verify-email?token=tok123';
    assert(t.includes('Ana'), 'contains name');
    assert(t.split('\n').includes(url), 'URL alone on its own line');
    assert(v.verificationEmailHtml('Ana', 'tok123').includes(url), 'URL matches HTML');
    assert(!t.includes('<'), 'no HTML tags');
    assert(t.includes('24 horas'), 'expiry note');
  }

  console.log('\npasswordResetText');
  {
    const t = p.passwordResetText('tok456', 'Ana');
    const url = 'https://example.test/auth/reset-password?token=tok456';
    assert(t.includes('Ana'), 'contains name');
    assert(t.split('\n').includes(url), 'URL alone on its own line');
    assert(p.passwordResetHtml('tok456', 'Ana').includes(url), 'URL matches HTML');
    assert(!t.includes('<'), 'no HTML tags');
    assert(t.includes('1 hora'), 'expiry note');
  }

  if (failed) {
    console.log(`\n${failed} FAILED`);
    process.exit(1);
  }
  console.log('\nAll passed');
}
main();
