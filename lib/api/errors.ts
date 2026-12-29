import { NextResponse } from 'next/server';

export const INTERNAL_SERVER_ERROR_MESSAGE = 'Error interno del servidor';

export function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export function unauthorized(message = 'No autorizado') {
  return NextResponse.json({ error: message }, { status: 401 });
}

export function forbidden(message = 'Acceso denegado') {
  return NextResponse.json({ error: message }, { status: 403 });
}

export function notFound(message = 'No encontrado') {
  return NextResponse.json({ error: message }, { status: 404 });
}

export function conflict(message: string) {
  return NextResponse.json({ error: message }, { status: 409 });
}

export function serverError(error: unknown) {
  console.error('[api] Server error:', error);
  return NextResponse.json({ error: INTERNAL_SERVER_ERROR_MESSAGE }, { status: 500 });
}
