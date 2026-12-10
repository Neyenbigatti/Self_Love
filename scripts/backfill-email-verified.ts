/**
 * Backfill users.email_verified after migration 0002.
 *
 * Conservative rule — mark as verified only:
 *   1. every professional (created by admin), and
 *   2. users with a used email_verification token AND no unused one left.
 *      (resend-verification invalidates old tokens by setting used_at but always
 *      leaves a new unused token, so "invalidated" users never match.)
 * email_verified_at stays NULL for backfilled users.
 *
 * Usage:
 *   npx tsx scripts/backfill-email-verified.ts           # dry run (counts only)
 *   npx tsx scripts/backfill-email-verified.ts --apply   # writes
 */
import 'dotenv/config';
import { createClient } from '@libsql/client';

const url = process.env.TURSO_DB_URL ?? 'file:./data/selflove.db';
const apply = process.argv.includes('--apply');

const ELIGIBLE = `
  email_verified = 0 AND (
    role = 'professional' OR id IN (
      SELECT vt.user_id FROM verification_tokens vt
      WHERE vt.type = 'email_verification' AND vt.used_at IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM verification_tokens v2
          WHERE v2.user_id = vt.user_id AND v2.type = 'email_verification'
            AND v2.used_at IS NULL
        )
    )
  )`;

async function run() {
  const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  console.log(`Target: ${url} (${apply ? 'APPLY' : 'dry run'})`);

  const eligible = await client.execute(`SELECT email, role FROM users WHERE ${ELIGIBLE}`);
  console.log(`Eligible users: ${eligible.rows.length}`);
  for (const r of eligible.rows) console.log(`  - ${r.email} (${r.role})`);

  if (apply) {
    const res = await client.execute(`UPDATE users SET email_verified = 1 WHERE ${ELIGIBLE}`);
    console.log(`✅ Updated ${res.rowsAffected} users`);
  } else {
    console.log('Dry run only. Re-run with --apply to write.');
  }
  client.close();
}

run().catch((err) => {
  console.error('❌ Backfill failed:', err);
  process.exit(1);
});
