import { NextResponse } from 'next/server';
import { gate } from './da-module-gate.js';

// Reachable without signing in: the server's health check and DA Core's
// manifest fetch both come from places with no session (FLEET-APP Part D §3).
const publicPaths = ['/api/health', '/.well-known/access-manifest.json'];

export default async function proxy(request) {
  const stop = await gate(request, { publicPaths }); // step 1: redirect, or 401 JSON
  if (stop) return stop;

  // Strip inbound x-its-* headers so nothing downstream can be told who someone is.
  const headers = new Headers(request.headers);
  for (const k of [...headers.keys()]) if (k.toLowerCase().startsWith('x-its-')) headers.delete(k);

  const res = NextResponse.next({ request: { headers } });
  const { pathname } = new URL(request.url);
  if (!publicPaths.includes(pathname)) res.headers.set('cache-control', 'private, no-store');
  return res;
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|lh/).*)'] };
