// da-module-gate.js
//
// STAND-IN. Replace this whole file with the official gate:
//   https://www.daeratulaqeeq.org/da-module-gate.js  (contrib/da-module-gate.js in core-module)
// It was written from FLEET-APP.md Part D because the official file could not be
// fetched when this app was scaffolded. It keeps the same two exports the contract
// shows, gate() and requireAccess(), so swapping it in should need no other change.
//
// Rules it follows (FLEET-APP.md Part D):
// - DA Core's addresses come from ${DA_CORE_URL}/.well-known/da-fleet.json, cached ~1 hour.
// - The session cookie is verified (RS256, issuer, JWKS), never decoded. A token with `pur`
//   is a mailed reset link, not a session.
// - Not signed in -> redirect to DA Core sign-in with the full return address,
//   or 401 JSON for API calls and Server Actions.
// - Authorisation is NOT decided here; pages and actions call requireAccess().
// - The envelope is fetched with the person's own cookie, redirect: "manual", fail closed.

import { createRemoteJWKSet, jwtVerify } from 'jose';

const HOUR = 60 * 60 * 1000;
let fleetCache = null;
let fleetAt = 0;
let jwks = null;
let jwksUrl = null;

function coreUrl() {
  const u = process.env.DA_CORE_URL;
  if (!u) throw new Error('DA_CORE_URL is not set');
  return u.replace(/\/$/, '');
}

export async function fleet() {
  if (fleetCache && Date.now() - fleetAt < HOUR) return fleetCache;
  const r = await fetch(`${coreUrl()}/.well-known/da-fleet.json`, { redirect: 'manual', cache: 'no-store' });
  if (!r.ok) throw Object.assign(new Error('fleet_unreachable'), { code: 'unreadable' });
  const j = await r.json();
  if (!j || !j.issuer || !j.cookie || !j.jwks || !j.login || !j.envelope) {
    throw Object.assign(new Error('fleet_malformed'), { code: 'unreadable' });
  }
  fleetCache = j;
  fleetAt = Date.now();
  return j;
}

function keySet(f) {
  if (!jwks || jwksUrl !== f.jwks) {
    jwks = createRemoteJWKSet(new URL(f.jwks));
    jwksUrl = f.jwks;
  }
  return jwks;
}

export function readCookie(cookieHeader, name) {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    if (part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

/** Verified identity from the cookie header, or null. */
export async function whoIsAsking(cookieHeader) {
  const f = await fleet();
  const value = readCookie(cookieHeader, f.cookie);
  if (!value) return null;
  try {
    const { payload } = await jwtVerify(value, keySet(f), { issuer: f.issuer, algorithms: ['RS256'] });
    if (payload.pur) return null; // a reset link is not a session
    return { itsId: String(payload.sub), name: payload.nm ?? null };
  } catch {
    return null; // expired, tampered with, or signed with a rotated key
  }
}

/** The address the browser used, behind the server's proxy. */
export function publicUrl(request) {
  const h = request.headers;
  const u = new URL(request.url);
  const host = h.get('x-forwarded-host') || h.get('host') || u.host;
  const proto = (h.get('x-forwarded-proto') || u.protocol.replace(':', '')).split(',')[0].trim();
  return `${proto}://${host}${u.pathname}${u.search}`;
}

function wantsJson(request) {
  const { pathname } = new URL(request.url);
  if (pathname.startsWith('/api/')) return true;
  if (request.headers.get('next-action')) return true; // a Server Action
  if (request.method !== 'GET' && request.method !== 'HEAD') return true;
  const accept = request.headers.get('accept') || '';
  return accept.includes('application/json') && !accept.includes('text/html');
}

/**
 * Step 1 of the gate: authenticated? Returns a Response to stop, or null to continue.
 * Never decides rights.
 */
export async function gate(request, { publicPaths = [] } = {}) {
  const { pathname } = new URL(request.url);
  if (publicPaths.some((p) => pathname === p || pathname.startsWith(p + '/'))) return null;

  let f;
  try {
    f = await fleet();
  } catch {
    return new Response(JSON.stringify({ error: 'dacore_unreachable', message: "DA Core can't be reached. Try again in a minute." }), {
      status: 503,
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
    });
  }

  const who = await whoIsAsking(request.headers.get('cookie'));
  if (who) return null;

  if (wantsJson(request)) {
    return new Response(JSON.stringify({ error: 'not_authenticated', login: f.login, login_return_param: f.login_return_param || 'redirect' }), {
      status: 401,
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
    });
  }
  const param = f.login_return_param || 'redirect';
  const to = `${f.login}?${param}=${encodeURIComponent(publicUrl(request))}`;
  return new Response(null, { status: 302, headers: { location: to, 'cache-control': 'no-store' } });
}

class AccessError extends Error {
  constructor(code, message) {
    super(message || code);
    this.code = code; // "unauthenticated" | "forbidden" | "unreadable"
  }
}

/** Fetch the person's envelope from DA Core with their own cookie. null = could not ask. */
export async function fetchEnvelope(cookieHeader) {
  const f = await fleet();
  let r;
  try {
    r = await fetch(f.envelope, { headers: { cookie: cookieHeader || '' }, redirect: 'manual', cache: 'no-store' });
  } catch {
    return { status: 'unreadable', envelope: null };
  }
  if (r.status === 401 || (r.status >= 300 && r.status < 400)) return { status: 'unauthenticated', envelope: null };
  if (!r.ok) return { status: 'unreadable', envelope: null };
  try {
    const env = await r.json();
    if (!env || typeof env !== 'object' || typeof env.mods !== 'object' || env.mods === null) return { status: 'unreadable', envelope: null };
    return { status: 'ok', envelope: env };
  } catch {
    return { status: 'unreadable', envelope: null };
  }
}

const LETTER = { view: 'v', create: 'c', edit: 'e', delete: 'd' };

/**
 * Does the envelope grant this? Fails closed.
 * envelope.mods.<MODULE_KEY>.res.<resource> with v/c/e/d, rule all|own, scopes, caps.
 */
export function allows(envelope, { resource, verb, cap, scope } = {}) {
  const key = process.env.MODULE_KEY;
  const row = envelope?.mods?.[key]?.res?.[resource];
  if (!row) return false; // absent row is a denial
  if (row.rule !== 'all' && row.rule !== 'own') return false; // missing rule is not "all"
  if (verb) {
    const l = LETTER[verb];
    if (!l || row[l] !== true) return false;
  }
  if (cap && !(Array.isArray(row.caps) && row.caps.includes(cap))) return false;
  if (row.rule === 'own') {
    if (!scope) return false; // own rule does not reach an unscoped question
    const scopes = Array.isArray(row.scopes) ? row.scopes : [];
    return scopes.some((s) => s && s.t === scope.t && String(s.id) === String(scope.id));
  }
  return true;
}

/** Step 2 of the gate, in a page or action, before anything is read. */
export async function requireAccess({ cookieHeader, resource, verb, cap, scope }) {
  const who = await whoIsAsking(cookieHeader).catch(() => null);
  if (!who) throw new AccessError('unauthenticated', 'Not signed in');
  const { status, envelope } = await fetchEnvelope(cookieHeader);
  if (status === 'unauthenticated') throw new AccessError('unauthenticated', 'Not signed in');
  if (status !== 'ok') throw new AccessError('unreadable', "Couldn't check your access with DA Core");
  if (resource && !allows(envelope, { resource, verb, cap, scope })) throw new AccessError('forbidden', 'Not allowed');
  return { who, envelope };
}
