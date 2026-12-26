/**
 * next.config headers test. Run with: npx tsx lib/seo/next-config.test.ts
 */
import { assert, finish } from '@/lib/security/test-setup';

async function main() {
  const mod = await import('../../next.config.mjs');
  const config = mod.default as {
    headers?: () => Promise<unknown>;
    redirects?: () => Promise<unknown[]>;
    allowedDevOrigins?: string[];
  };
  assert(typeof config.headers === 'function', 'headers() defined');
  const headers = config.headers ? await config.headers() : [];
  const noindex = [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }];
  assert(
    JSON.stringify(headers) === JSON.stringify([
      { source: '/dashboard', headers: noindex },
      { source: '/dashboard/:path*', headers: noindex },
      { source: '/patient', headers: noindex },
      { source: '/patient/:path*', headers: noindex },
    ]),
    `headers exact: ${JSON.stringify(headers)}`,
  );
  // PRESERVE: existing config untouched
  assert(JSON.stringify(config.allowedDevOrigins) === '["192.168.*.*"]', 'allowedDevOrigins unchanged');
  const redirects = config.redirects ? await config.redirects() : [];
  assert(
    JSON.stringify(redirects) === JSON.stringify([
      { source: '/dashboard/clinical-history', destination: '/dashboard/patients', permanent: true },
    ]),
    'redirects unchanged',
  );
  finish();
}
main().catch((e) => { console.error(e); process.exit(1); });
