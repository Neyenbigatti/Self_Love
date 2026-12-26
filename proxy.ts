import { jwtVerify } from 'jose';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { env } from '@/lib/env';

const JWT_SECRET = new TextEncoder().encode(env.JWT_SECRET);

async function verifyToken(
  token: string,
): Promise<{ sub: string; role: string } | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return payload as { sub: string; role: string };
  } catch {
    return null;
  }
}

// NOTE: signature/expiry/role only (Node.js runtime, no DB access). Session
// revocation (users.sessionVersion vs the `sv` claim) is enforced in
// getSession() (lib/auth/session.ts), which every API route uses.
export async function proxy(request: NextRequest) {
  const token = request.cookies.get('session')?.value;
  const payload = token ? await verifyToken(token) : null;
  const { pathname } = request.nextUrl;

  // Allow auth API routes (login, register, logout, me, verify-email, resend-verification)
  if (pathname.startsWith('/api/auth')) {
    return NextResponse.next();
  }

  // Dashboard → professional only
  if (pathname.startsWith('/dashboard')) {
    if (!payload || payload.role !== 'professional') {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // Patient portal → patient only (prepared for Phase 4)
  if (pathname.startsWith('/patient')) {
    if (!payload || payload.role !== 'patient') {
      return NextResponse.redirect(new URL('/login', request.url));
    }
  }

  return NextResponse.next();
}

// Static files and Next.js internals are excluded from the proxy
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|placeholder-).*)',
  ],
};
