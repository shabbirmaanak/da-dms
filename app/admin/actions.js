'use server';
import { revalidatePath } from 'next/cache';
import { getAccess, can } from '@/lib/access';
import { db } from '@/lib/db';
import { audit } from '@/lib/audit';
import { plain } from '@/lib/sanitize';

async function editor(resource) {
  const a = await getAccess();
  if (a.status !== 'ok') return { error: a.status === 'unauthenticated' ? 'You are signed out.' : "Couldn't check your access with DA Core." };
  if (!can(a.envelope, resource, 'edit')) return { error: 'You are not allowed to change this.' };
  return { a };
}

/** Who holds a signing seat: a list of ITS IDs. */
export async function saveSlot(slotId, itsText) {
  const { a, error } = await editor('matrix');
  if (error) return { error };
  const ids = [...new Set(String(itsText || '').split(/[\s,]+/).map((x) => x.trim()).filter((x) => /^\d{6,10}$/.test(x)))];
  await db().begin(async (tx) => {
    await tx`update signing_slots set its_ids = ${ids}, updated_by = ${a.who.itsId}, updated_at = now() where id = ${slotId}`;
    await audit(tx, { event: 'Signing seat changed', who: a.who, remark: slotId, payload: { its_ids: ids } });
  });
  revalidatePath('/admin');
  return { ok: true };
}

/** Signing order for one matrix rule, as slot ids. The Executive Head is always added last. */
export async function saveRule(ruleId, slotsText) {
  const { a, error } = await editor('matrix');
  if (error) return { error };
  const valid = new Set((await db()`select id from signing_slots`).map((r) => r.id));
  const slots = String(slotsText || '').split(/[\s,→>]+/).map((x) => x.trim()).filter((x) => valid.has(x) && x !== 'executive_head');
  await db().begin(async (tx) => {
    await tx`update matrix_rules set slots = ${slots}, updated_by = ${a.who.itsId}, updated_at = now() where id = ${Number(ruleId)}`;
    await audit(tx, { event: 'Authority matrix changed', who: a.who, remark: `rule ${ruleId}`, payload: { slots } });
  });
  revalidatePath('/admin');
  return { ok: true };
}

export async function addIdarah(name) {
  const { a, error } = await editor('matrix');
  if (error) return { error };
  const n = plain(name, 120);
  if (!n) return { error: 'Type the Idarah name' };
  const id = n.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || `idarah_${Date.now()}`;
  await db().begin(async (tx) => {
    await tx`insert into idarahs (id, name, updated_by) values (${id}, ${n}, ${a.who.itsId}) on conflict (id) do update set name = excluded.name, active = true`;
    await audit(tx, { event: 'Idarah added', who: a.who, remark: n });
  });
  revalidatePath('/admin');
  return { ok: true };
}
