import 'server-only';
import { db } from '@/lib/db';
import { can, typesAllowed, idarahsAllowed, DOC_TYPES } from '@/lib/access';
import { loadSlots, PHYSICAL } from '@/lib/workflow';

const capTypes = (env, resource, cap) => DOC_TYPES.filter((t) => can(env, resource, undefined, { cap, scope: { t: 'doc_type', id: t } }));

/** Files waiting for this person, worked out from their DA Core rights. */
export async function inbox(access) {
  const sql = db();
  const env = access.envelope;
  const me = access.who.itsId;
  const slots = await loadSlots();
  const mySlots = Object.values(slots).filter((s) => (s.its_ids || []).includes(me)).map((s) => s.id);
  const review = capTypes(env, 'review', 'clear_for_signing');
  const sign = capTypes(env, 'signature', 'sign');
  const assign = capTypes(env, 'araz', 'assign_print');
  const printed = capTypes(env, 'araz', 'mark_printed');
  const custody = capTypes(env, 'araz', 'record_custody');
  const send = capTypes(env, 'araz', 'send_office_note');
  const jawab = typesAllowed(env, 'jawab', 'create');
  const file = capTypes(env, 'dms', 'file_record');
  const idr = idarahsAllowed(env, 'referral', undefined, 'acknowledge');
  const idrDone = idarahsAllowed(env, 'referral', undefined, 'mark_done');
  const anyIdr = idr === 'all' || idrDone === 'all' ? 'all' : [...new Set([...(idr || []), ...(idrDone || [])])];

  const waiting = await sql`
    select d.*, (select count(*)::int from referrals r where r.document_id = d.id and r.status <> 'done') as open_refs
    from documents d
    where
      (d.status = 'hod_review' and d.doc_type = any(${review}::text[]))
      or (d.status = 'signing' and d.doc_type = any(${sign}::text[]) and d.signers[d.sign_index + 1] = any(${mySlots}::text[]))
      or (d.status = 'to_print' and d.doc_type = any(${assign}::text[]))
      or (d.status = 'printing' and ((d.print_by = 'ops' and d.doc_type = any(${printed}::text[])) or (d.print_by = 'initiator' and d.initiator_its = ${me})))
      or (d.status in ('printed','with_araz','awaiting_jawab','jawab_back') and d.doc_type = any(${custody}::text[]))
      or (d.status = 'jawab_back' and d.doc_type = any(${jawab}::text[]))
      or (d.status = 'to_send' and d.doc_type = any(${send}::text[]))
      or (d.status = 'to_archive' and d.doc_type = any(${file}::text[]))
      or (d.status = 'referrals' and exists (
            select 1 from referrals r where r.document_id = d.id and r.status <> 'done'
            and (${anyIdr === 'all'} or r.idarah_id = any(${anyIdr === 'all' ? [] : anyIdr}::text[]))))
    order by d.last_moved_at asc
    limit 200`;
  const mine = await sql`select * from documents where initiator_its = ${me} and status in ('draft','returned') order by updated_at desc limit 100`;
  return { waiting, mine, slots };
}

export async function trackerRows(access) {
  const sql = db();
  const env = access.envelope;
  const visible = DOC_TYPES.filter((t) => ['araz', 'dms', 'review', 'signature'].some((r) => can(env, r, 'view', { scope: { t: 'doc_type', id: t } })));
  return sql`select id, ref_no, temp_no, subject, doc_type, status, araz_targets, araz_index, print_by, last_moved_at
             from documents where status = any(${PHYSICAL}::text[]) and doc_type = any(${visible}::text[]) order by last_moved_at asc limit 500`;
}

export async function dmsSearch(access, q, type) {
  const sql = db();
  const types = typesAllowed(access.envelope, 'dms', 'view');
  const t = type && types.includes(type) ? [type] : types;
  const like = `%${(q || '').trim()}%`;
  return sql`select d.id, d.ref_no, d.subject, d.doc_type, d.filed_at, d.physical, d.araz_targets, j.jawab_type
             from documents d left join jawabs j on j.document_id = d.id
             where d.status = 'filed' and d.doc_type = any(${t}::text[])
               and (${!q} or d.ref_no ilike ${like} or d.subject ilike ${like} or d.body_html ilike ${like} or j.summary ilike ${like})
             order by d.filed_at desc limit 200`;
}

export async function documentDetail(id) {
  const sql = db();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [doc] = await sql`select * from documents where id = ${id}`;
  if (!doc) return null;
  const [sigs, notes, log, jawab, refs, atts, tpl] = await Promise.all([
    sql`select * from signatures where document_id = ${id} and voided_at is null order by id`,
    sql`select * from annotations where document_id = ${id} order by id`,
    sql`select * from audit_log where document_id = ${id} order by id`,
    sql`select * from jawabs where document_id = ${id}`,
    sql`select r.*, i.name as idarah_name from referrals r join idarahs i on i.id = r.idarah_id where r.document_id = ${id} order by r.id`,
    sql`select * from attachments where document_id = ${id} order by id`,
    sql`select * from templates where id = ${doc.template_id}`,
  ]);
  return { doc, sigs, notes, log, jawab: jawab[0] || null, refs, atts, tpl: tpl[0] || null };
}

export async function findByRef(ref) {
  const [d] = await db()`select id from documents where ref_no = ${ref}`;
  return d?.id || null;
}

export async function templatesFor(access) {
  const types = typesAllowed(access.envelope, 'document', 'create');
  return db()`select * from templates where active and doc_type = any(${types}::text[]) order by doc_type, name`;
}

export async function idarahList() {
  return db()`select id, name from idarahs where active order by name`;
}
