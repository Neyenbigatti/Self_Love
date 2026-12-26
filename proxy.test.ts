/**
 * Proxy (formerly middleware) behavior tests. No DB access, no real secrets.
 * Run with: npx tsx proxy.test.ts
 * PROXY_TARGET=./middleware runs the same assertions against the legacy file.
 */
import { assert, finish } from '@/lib/security/test-setup';

async function main() {
  const target = process.env.PROXY_TARGET ?? './proxy';
  const mod = await import(target);
  const fn: (req: any) => Promise<Response> = mod.proxy ?? mod.middleware;
  const { createToken } = await import('@/lib/auth');
  const { NextRequest } = await import('next/server');
  console.log(`target: ${target} (export: ${mod.proxy ? 'proxy' : 'middleware'})`);

  // Next compiles config.matcher with path-to-regexp; this one is a plain negative lookahead.
  const matchers: string[] = mod.config.matcher;
  const matches = (p: string) => matchers.some((m) => new RegExp(`^${m}$`).test(p));

  const pro = await createToken({ sub: 'u1', role: 'professional', sessionVersion: 0 });
  const pat = await createToken({ sub: 'u2', role: 'patient', sessionVersion: 0 });

  async function run(path: string, token?: string) {
    // Mirrors Next: the proxy only runs when the matcher matches.
    if (!matches(path)) return 'SKIPPED(matcher)';
    const req = new NextRequest(`http://localhost:3000${path}`, {
      headers: token ? { cookie: `session=${token}` } : {},
    });
    const res = await fn(req);
    const loc = res.headers.get('location');
    const next = res.headers.get('x-middleware-next');
    return loc ? `${res.status} -> ${new URL(loc).pathname}${new URL(loc).search}` : `${res.status} next=${next}`;
  }

  const cases: [string, string, string | undefined, string][] = [
    ['anon dashboard', '/dashboard', undefined, '307 -> /login?redirect=%2Fdashboard'],
    ['anon dashboard sub', '/dashboard/patients', undefined, '307 -> /login?redirect=%2Fdashboard%2Fpatients'],
    ['anon patient portal', '/patient', undefined, '307 -> /login'],
    ['anon patient sub', '/patient/appointments', undefined, '307 -> /login'],
    ['anon home', '/', undefined, '200 next=1'],
    ['anon public page', '/about', undefined, '200 next=1'],
    ['patient -> dashboard', '/dashboard', pat, '307 -> /login?redirect=%2Fdashboard'],
    ['patient -> patient', '/patient', pat, '200 next=1'],
    ['professional -> patient', '/patient', pro, '307 -> /login'],
    ['professional -> dashboard', '/dashboard/x', pro, '200 next=1'],
    ['professional -> landing', '/', pro, '200 next=1'],
    ['professional -> login page', '/login', pro, '200 next=1'],
    ['garbage token -> dashboard', '/dashboard', 'garbage', '307 -> /login?redirect=%2Fdashboard'],
    ['garbage token -> patient', '/patient', 'garbage', '307 -> /login'],
    ['api/auth anon', '/api/auth/login', undefined, '200 next=1'],
    ['api/auth w/ token', '/api/auth/me', pro, '200 next=1'],
    ['api other', '/api/patients', undefined, '200 next=1'],
    ['static _next/static', '/_next/static/chunk.js', undefined, 'SKIPPED(matcher)'],
    ['static _next/image', '/_next/image', undefined, 'SKIPPED(matcher)'],
    ['favicon', '/favicon.ico', undefined, 'SKIPPED(matcher)'],
    ['icon', '/icon.png', undefined, 'SKIPPED(matcher)'],
    ['apple-icon', '/apple-icon.png', undefined, 'SKIPPED(matcher)'],
    ['placeholder-', '/placeholder-logo.png', undefined, 'SKIPPED(matcher)'],
  ];

  for (const [label, path, token, expected] of cases) {
    const got = await run(path, token);
    console.log(`  RESULT | ${label} | ${path} | ${got}`);
    assert(got === expected, `${label}: ${path} => ${expected} (got ${got})`);
  }
  finish();
}

main().catch((e) => { console.error(e); process.exit(1); });
