import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { whoIsAsking, fetchEnvelope, allows, fleet, publicUrl } from '@/da-module-gate.js';

/**
 * One DA Core round trip per request: who is asking and what they may do.
 * status: "ok" | "unauthenticated" | "unreadable"
 */
export const getAccess = cache(async () => {
  const h = await headers();
  const cookieHeader = h.get('cookie') || '';
  let who = null;
  try {
    who = await whoIsAsking(cookieHeader);
  } catch {
    return { status: 'unreadable', who: null, envelope: null, cookieHeader };
  }
  if (!who) return { status: 'unauthenticated', who: null, envelope: null, cookieHeader };
  const { status, envelope } = await fetchEnvelope(cookieHeader);
  return { status, who, envelope, cookieHeader };
});

/** Send someone whose session expired mid-visit back through DA Core sign-in. */
export async function toSignIn() {
  const f = await fleet();
  const h = await headers();
  const host = h.get('x-forwarded-host') || h.get('host');
  const proto = h.get('x-forwarded-proto') || 'https';
  const path = h.get('x-invoke-path') || '/';
  redirect(`${f.login}?${f.login_return_param || 'redirect'}=${encodeURIComponent(`${proto}://${host}${path}`)}`);
}

export function can(envelope, resource, verb, opts = {}) {
  return allows(envelope, { resource, verb, cap: opts.cap, scope: opts.scope });
}

export const DOC_TYPES = ['IST', 'MNZ', 'RPT', 'ON'];

/** Document types (doc_type scope) on which the person holds resource/verb/cap. */
export function typesAllowed(envelope, resource, verb, cap) {
  return DOC_TYPES.filter((t) => allows(envelope, { resource, verb, cap, scope: { t: 'doc_type', id: t } }));
}

/** Idarah ids (idarah scope) on which the person holds resource/verb/cap; 'all' if unrestricted. */
export function idarahsAllowed(envelope, resource, verb, cap) {
  const row = envelope?.mods?.[process.env.MODULE_KEY]?.res?.[resource];
  if (!row) return [];
  if (row.rule === 'all') return allows(envelope, { resource, verb, cap }) ? 'all' : [];
  if (row.rule !== 'own') return [];
  return (row.scopes || [])
    .filter((s) => s && s.t === 'idarah')
    .map((s) => String(s.id))
    .filter((id) => allows(envelope, { resource, verb, cap, scope: { t: 'idarah', id } }));
}

export { publicUrl };
