import 'server-only';
import { randomBytes } from 'node:crypto';
import { db } from '@/lib/db';
import { audit, bodyHash } from '@/lib/audit';
import { can } from '@/lib/access';
import { cleanBody, plain } from '@/lib/sanitize';
import { hijriYear } from '@/lib/hijri';

export const TYPES = { IST: 'Istirshad', MNZ: 'Manzoori', RPT: 'Report', ON: 'Office Note' };
export const STATUS = {
  draft: 'Draft', returned: 'Returned', hod_review: 'HOD review', signing: 'Signing',
  to_print: 'To print', printing: 'Printing', printed: 'Printed', with_araz: 'With Araz Karnar',
  awaiting_jawab: 'Awaiting Jawab', jawab_back: 'Jawab back', to_send: 'To send',
  referrals: 'Referrals', to_archive: 'To archive', filed: 'Filed',
};
export const PHYSICAL = ['to_print', 'printing', 'printed', 'with_araz', 'awaiting_jawab', 'jawab_back', 'to_send', 'referrals', 'to_archive'];
export const ON_CATS = { sk: 'Saadat Kiram (through Araz)', idarah: 'An Idarah', person: 'Respected personnel', internal: 'Internal memo' };
export const AUTHORITY = { sk: 'Saadat Kiram', hi: 'Hazrat Imamiyah' };
export const JAWAB_TYPES = ['Approved', 'Approved with conditions', 'Not approved', 'Guidance given', 'Deferred / come again', 'Direct reply given'];
export const EXEC_HEAD = 'executive_head';

const scopeOf = (doc) => ({ t: 'doc_type', id: doc.doc_type });

export function arazTargets(doc) {
  if (doc.doc_type === 'ON') return doc.on_category === 'sk' ? ['sk'] : [];
  return doc.form === 'sajadaat' ? ['sk', 'hi'] : ['sk'];
}

export function fillTemplate(html, fields) {
  return String(html || '').replace(/\{([^}]+)\}/g, (m, k) => {
    const v = fields?.[k];
    return v ? String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]) : m;
  });
}

export async function loadSlots(tx = db()) {
  const rows = await tx`select id, label, its_ids, sort from signing_slots order by sort, id`;
  return Object.fromEntries(rows.map((r) => [r.id, r]));
}

/** Signing order for a document: matrix slots, then the Executive Head, always last. */
export async function signersFor(tx, doc) {
  const rules = await tx`select * from matrix_rules where doc_type = ${doc.doc_type} order by (template_id is null), sort, id`;
  const amount = Number(doc.amount) || 0;
  const rule = rules.find((r) =>
    (!r.template_id || r.template_id === doc.template_id) &&
    (r.min_amount == null || amount >= Number(r.min_amount)) &&
    (r.max_amount == null || amount <= Number(r.max_amount)));
  const slots = (rule?.slots || []).filter((s) => s !== EXEC_HEAD);
  return [...slots, EXEC_HEAD];
}

// ---------- who may do what (also drives the buttons on screen) ----------

const capOn = (a, doc, resource, cap) => can(a.envelope, resource, undefined, { cap, scope: scopeOf(doc) });
const inSlot = (a, slots, slotId) => !!slotId && (slots[slotId]?.its_ids || []).includes(a.who.itsId);

export const ACTIONS = {
  submit: { from: ['draft', 'returned'], label: 'Submit to HOD for proof check', tone: 'pri',
    allowed: (a, doc) => doc.initiator_its === a.who.itsId && can(a.envelope, 'document', 'edit', { scope: scopeOf(doc) }) },
  clear: { from: ['hod_review'], label: 'Clear for signatures', tone: 'pri',
    allowed: (a, doc) => capOn(a, doc, 'review', 'clear_for_signing') },
  hod_return: { from: ['hod_review'], label: 'Return with editorial notes', tone: 'warn', input: 'remark_required',
    allowed: (a, doc) => capOn(a, doc, 'review', 'return_with_notes') },
  sign: { from: ['signing'], label: 'Approve and sign', tone: 'pri', input: 'remark', confirm: 'Your signature, name, position, Gregorian and Hijri date and a verification code will be stamped on this version.',
    allowed: (a, doc, slots) => capOn(a, doc, 'signature', 'sign') && inSlot(a, slots, doc.signers[doc.sign_index]) },
  request_edits: { from: ['signing'], label: 'Ask for edits', tone: 'warn', input: 'remark_required',
    allowed: (a, doc, slots) => capOn(a, doc, 'signature', 'request_edits') && inSlot(a, slots, doc.signers[doc.sign_index]) },
  print_self: { from: ['to_print'], label: 'I will print it', tone: 'pri',
    allowed: (a, doc) => capOn(a, doc, 'araz', 'assign_print') },
  assign_print: { from: ['to_print'], label: 'Assign printing…', input: 'print_to',
    allowed: (a, doc) => capOn(a, doc, 'araz', 'assign_print') },
  mark_printed: { from: ['printing'], label: 'Printed and handed over', tone: 'pri',
    allowed: (a, doc) => (doc.print_by === 'ops' && capOn(a, doc, 'araz', 'mark_printed')) || (doc.print_by === 'initiator' && doc.initiator_its === a.who.itsId) },
  received: { from: ['printed'], label: 'QR scan: received the paper', tone: 'pri',
    allowed: (a, doc) => capOn(a, doc, 'araz', 'record_custody') },
  araz_done: { from: ['with_araz'], label: (doc) => `QR scan: Araz done with ${AUTHORITY[doc.araz_targets[doc.araz_index]] || ''}`, tone: 'pri',
    allowed: (a, doc) => capOn(a, doc, 'araz', 'record_custody') },
  signed_off: { from: ['awaiting_jawab'], label: (doc) => `Signed off by ${AUTHORITY[doc.araz_targets[doc.araz_index]]}: take to ${AUTHORITY[doc.araz_targets[doc.araz_index + 1]]}`, tone: 'pri',
    when: (doc) => doc.araz_index < doc.araz_targets.length - 1,
    allowed: (a, doc) => capOn(a, doc, 'araz', 'record_custody') },
  jawab_back: { from: ['awaiting_jawab'], label: 'QR scan: Jawab back', tone: 'pri',
    when: (doc) => doc.araz_index >= doc.araz_targets.length - 1,
    allowed: (a, doc) => capOn(a, doc, 'araz', 'record_custody') },
  hand_to_ops: { from: ['jawab_back'], label: 'Hand the file and records to Operations',
    allowed: (a, doc) => capOn(a, doc, 'araz', 'record_custody') },
  record_jawab: { from: ['jawab_back'], label: 'Record the Jawab', tone: 'pri', input: 'jawab',
    allowed: (a, doc) => can(a.envelope, 'jawab', 'create', { scope: scopeOf(doc) }) },
  send: { from: ['to_send'], label: 'Send it', tone: 'pri', input: 'send',
    allowed: (a, doc) => capOn(a, doc, 'araz', 'send_office_note') },
  file: { from: ['to_archive'], label: 'File it: record shelf and box', tone: 'pri', input: 'physical',
    allowed: (a, doc) => capOn(a, doc, 'dms', 'file_record') },
};

export function availableActions(access, doc, slots) {
  if (!access?.who || !access.envelope) return [];
  return Object.entries(ACTIONS)
    .filter(([, d]) => d.from.includes(doc.status) && (!d.when || d.when(doc)) && d.allowed(access, doc, slots))
    .map(([key, d]) => ({ key, label: typeof d.label === 'function' ? d.label(doc) : d.label, tone: d.tone || '', input: d.input || null, confirm: d.confirm || null }));
}

/** Who may open a document at all. */
export function canView(access, doc, slots, refs = []) {
  if (!access?.who || !access.envelope) return false;
  const me = access.who.itsId;
  if (doc.initiator_its === me) return true;
  if (doc.signers.some((s) => (slots[s]?.its_ids || []).includes(me))) return true;
  const sc = { scope: scopeOf(doc) };
  if (can(access.envelope, 'dms', 'view', sc)) return true;
  for (const r of ['review', 'signature', 'araz', 'jawab']) if (can(access.envelope, r, 'view', sc)) return true;
  // An Idarah contact may open a file that holds a referral to their Idarah.
  if (refs.some((r) => can(access.envelope, 'referral', 'view', { scope: { t: 'idarah', id: r.idarah_id } }))) return true;
  return false;
}

// ---------- writes ----------

class WorkflowError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

async function lockDoc(tx, id) {
  const [doc] = await tx`select * from documents where id = ${id} for update`;
  if (!doc) throw new WorkflowError('not_found', 'Document not found');
  return doc;
}

async function issueRef(tx, doc, who) {
  if (doc.ref_no) return doc.ref_no;
  const year = hijriYear();
  const [row] = await tx`insert into serials (doc_type, hijri_year, last) values (${doc.doc_type}, ${year}, 1)
                         on conflict (doc_type, hijri_year) do update set last = serials.last + 1 returning last`;
  const ref = `DA/${doc.doc_type}/${doc.dept_code}/${year}/${String(row.last).padStart(4, '0')}`;
  await tx`update documents set ref_no = ${ref} where id = ${doc.id}`;
  await audit(tx, { documentId: doc.id, version: doc.version, event: 'Project Id issued', who, remark: ref });
  return ref;
}

const initialsOf = (name) => (name || '').split(/\s+/).filter((w) => /^\p{L}/u.test(w)).slice(0, 3).map((w) => w[0].toUpperCase() + '.').join('');

export async function createDraft(access, input) {
  const { who, envelope } = access;
  const sql = db();
  const [tpl] = await sql`select * from templates where id = ${input.templateId} and active`;
  if (!tpl) throw new WorkflowError('bad_input', 'Template not found');
  if (!can(envelope, 'document', 'create', { scope: { t: 'doc_type', id: tpl.doc_type } })) throw new WorkflowError('forbidden', 'Not allowed to draft this type');
  const fields = Object.fromEntries((tpl.fields || []).map((k) => [k, plain(input.fields?.[k], 500)]));
  const amount = Number(String(fields.Amount || '').replace(/[^\d.]/g, '')) || null;
  const body = input.bodyHtml ? cleanBody(input.bodyHtml) : fillTemplate(tpl.body_html, fields);
  return sql.begin(async (tx) => {
    const [{ n }] = await tx`select nextval('draft_no_seq') as n`;
    const [doc] = await tx`insert into documents
      (temp_no, doc_type, template_id, template_version, form, on_category, on_target, subject, dept_code, amount, fields, body_html, initiator_its, initiator_initials, updated_by)
      values (${'DRAFT-' + n}, ${tpl.doc_type}, ${tpl.id}, ${tpl.version},
              ${tpl.doc_type === 'ON' ? null : (input.form === 'sajadaat' ? 'sajadaat' : 'taslimaat')},
              ${tpl.doc_type === 'ON' ? (ON_CATS[input.onCategory] ? input.onCategory : 'internal') : null},
              ${tpl.doc_type === 'ON' ? plain(input.onTarget, 200) || null : null},
              ${plain(input.subject, 300)}, ${plain(input.deptCode, 12).toUpperCase() || 'HQ'}, ${amount},
              ${tx.json(fields)}, ${body}, ${who.itsId}, ${initialsOf(who.name)}, ${who.itsId})
      returning *`;
    await audit(tx, { documentId: doc.id, version: 1, event: 'Created', who, remark: tpl.name });
    return doc;
  });
}

export async function saveDraft(access, id, input) {
  const { who } = access;
  return db().begin(async (tx) => {
    const doc = await lockDoc(tx, id);
    if (!['draft', 'returned'].includes(doc.status) || doc.initiator_its !== who.itsId || !can(access.envelope, 'document', 'edit', { scope: scopeOf(doc) })) {
      throw new WorkflowError('forbidden', 'This document cannot be edited now');
    }
    const body = input.bodyHtml != null ? cleanBody(input.bodyHtml) : doc.body_html;
    const subject = input.subject != null ? plain(input.subject, 300) : doc.subject;
    const changed = body !== doc.body_html || subject !== doc.subject;
    await tx`update documents set body_html = ${body}, subject = ${subject},
               form = ${doc.doc_type === 'ON' ? null : (input.form === 'sajadaat' ? 'sajadaat' : input.form === 'taslimaat' ? 'taslimaat' : doc.form)},
               on_category = ${doc.doc_type === 'ON' ? (ON_CATS[input.onCategory] ? input.onCategory : doc.on_category) : null},
               on_target = ${doc.doc_type === 'ON' ? (input.onTarget != null ? plain(input.onTarget, 200) : doc.on_target) : null},
               updated_at = now(), updated_by = ${who.itsId}
             where id = ${id}`;
    if (changed) {
      const lastEv = await tx`select event, created_at from audit_log where document_id = ${id} order by id desc limit 1`;
      if (!(lastEv[0]?.event === 'Edited' && Date.now() - new Date(lastEv[0].created_at).getTime() < 60000)) {
        await audit(tx, { documentId: id, version: doc.version, event: 'Edited', who, remark: 'Text edited on the page' });
      }
    }
    return { ok: true };
  });
}

const move = (tx, id, set, who) => tx`update documents set ${tx(set)}, updated_at = now(), updated_by = ${who.itsId}, last_moved_at = now() where id = ${id}`;

export async function runAction(access, id, key, input = {}) {
  const def = ACTIONS[key];
  if (!def) throw new WorkflowError('bad_input', 'Unknown action');
  const { who } = access;
  return db().begin(async (tx) => {
    const doc = await lockDoc(tx, id);
    const slots = await loadSlots(tx);
    if (!def.from.includes(doc.status) || (def.when && !def.when(doc))) throw new WorkflowError('conflict', 'The document has moved on. Refresh the page.');
    if (!def.allowed(access, doc, slots)) throw new WorkflowError('forbidden', 'You are not allowed to do this');
    const remark = plain(input.remark, 2000) || null;
    if (def.input === 'remark_required' && !remark) throw new WorkflowError('bad_input', 'A remark is required');
    const ev = (event, r = remark, payload = null) => audit(tx, { documentId: id, version: doc.version, event, who, remark: r, payload });

    switch (key) {
      case 'submit': {
        const fromReturn = doc.status === 'returned';
        let version = doc.version;
        if (fromReturn) {
          version += 1;
          const voided = await tx`update signatures set voided_at = now() where document_id = ${id} and voided_at is null returning id`;
          if (voided.length) await ev('Earlier signatures voided: text changed', null);
        }
        const signers = await signersFor(tx, doc);
        await tx`insert into document_versions (document_id, version, subject, body_html, body_hash, created_by)
                 values (${id}, ${version}, ${doc.subject}, ${doc.body_html}, ${bodyHash(doc.subject, doc.body_html)}, ${who.itsId})`;
        await move(tx, id, { status: 'hod_review', version, signers, sign_index: 0, araz_targets: arazTargets(doc), araz_index: 0, submitted_at: doc.submitted_at || new Date(), returned_by: null }, who);
        await audit(tx, { documentId: id, version, event: fromReturn ? `Resubmitted to HOD (v${version})` : 'Submitted to HOD', who });
        await issueRef(tx, { ...doc, version }, who);
        break;
      }
      case 'clear':
        await move(tx, id, { status: 'signing', sign_index: 0 }, who);
        await ev('Cleared by HOD');
        break;
      case 'hod_return':
      case 'request_edits':
        await move(tx, id, { status: 'returned', returned_by: who.itsId }, who);
        await tx`insert into annotations (document_id, version, body, author_its, author_name) values (${id}, ${doc.version}, ${(key === 'hod_return' ? 'HOD notes: ' : 'Edits requested: ') + remark}, ${who.itsId}, ${who.name})`;
        await ev(key === 'hod_return' ? 'Returned with editorial notes' : 'Edits requested');
        break;
      case 'sign': {
        const slotId = doc.signers[doc.sign_index];
        const code = randomBytes(4).toString('hex').toUpperCase();
        await tx`insert into signatures (document_id, version, slot_id, slot_label, signer_its, signer_name, body_hash, code)
                 values (${id}, ${doc.version}, ${slotId}, ${slots[slotId]?.label || slotId}, ${who.itsId}, ${who.name}, ${bodyHash(doc.subject, doc.body_html)}, ${code})`;
        await ev(`Approved and signed (${slots[slotId]?.label || slotId})`, remark, { code });
        const next = doc.sign_index + 1;
        if (next < doc.signers.length) {
          await move(tx, id, { sign_index: next }, who);
        } else if (doc.doc_type === 'ON' && doc.on_category !== 'sk') {
          await move(tx, id, { sign_index: next, status: 'to_send' }, who);
          await audit(tx, { documentId: id, version: doc.version, event: 'All signed: forwarded to Operations to send', who: null });
        } else {
          await move(tx, id, { sign_index: next, status: 'to_print' }, who);
          await audit(tx, { documentId: id, version: doc.version, event: 'All signed: auto-forwarded to Araz Karnar Executive', who: null });
        }
        break;
      }
      case 'print_self':
        await move(tx, id, { status: 'printed', print_by: 'akx' }, who);
        await ev('Printed by Araz Karnar Executive');
        break;
      case 'assign_print': {
        const to = input.printTo === 'initiator' ? 'initiator' : 'ops';
        await move(tx, id, { status: 'printing', print_by: to }, who);
        await ev(`Printing assigned to ${to === 'ops' ? 'Operations' : 'the initiator'}`);
        break;
      }
      case 'mark_printed':
        await move(tx, id, { status: 'printed' }, who);
        await ev('Printed and handed over');
        break;
      case 'received':
        await tx`insert into custody_events (document_id, action, actor_its) values (${id}, 'received', ${who.itsId})`;
        await move(tx, id, { status: 'with_araz' }, who);
        await ev('QR scan: received by Araz Karnar');
        break;
      case 'araz_done':
        await tx`insert into custody_events (document_id, action, actor_its) values (${id}, ${'araz_done_' + doc.araz_targets[doc.araz_index]}, ${who.itsId})`;
        await move(tx, id, { status: 'awaiting_jawab' }, who);
        await ev(`QR scan: Araz done (${AUTHORITY[doc.araz_targets[doc.araz_index]]})`);
        break;
      case 'signed_off':
        await move(tx, id, { status: 'with_araz', araz_index: doc.araz_index + 1 }, who);
        await ev(`Signed off by ${AUTHORITY[doc.araz_targets[doc.araz_index]]}`);
        break;
      case 'jawab_back':
        await tx`insert into custody_events (document_id, action, actor_its) values (${id}, 'jawab_back', ${who.itsId})`;
        await move(tx, id, { status: 'jawab_back' }, who);
        await ev('QR scan: Jawab back');
        break;
      case 'hand_to_ops':
        await tx`insert into custody_events (document_id, action, actor_its) values (${id}, 'handed_to_ops', ${who.itsId})`;
        await ev('File and records handed to Operations');
        break;
      case 'record_jawab': {
        const type = JAWAB_TYPES.includes(input.jawabType) ? input.jawabType : null;
        const summary = plain(input.summary, 4000);
        if (!type || !summary) throw new WorkflowError('bad_input', 'Choose the Jawab type and type a summary');
        const fileKey = typeof input.fileKey === 'string' && input.fileKey.startsWith(`jawab/${id}/`) ? input.fileKey : null;
        await tx`insert into jawabs (document_id, jawab_type, summary, authority, file_key, file_type, file_size, recorded_by)
                 values (${id}, ${type}, ${summary}, ${doc.araz_targets.at(-1) || null}, ${fileKey}, ${fileKey ? plain(input.fileType, 100) : null}, ${fileKey ? Number(input.fileSize) || null : null}, ${who.itsId})`;
        await ev(`Jawab recorded: ${type}`, summary);
        const valid = new Set((await tx`select id from idarahs where active`).map((r) => r.id));
        const ids = [...new Set((input.idarahIds || []).filter((x) => valid.has(x)))];
        const extract = plain(input.extract, 2000) || summary;
        for (const iid of ids) {
          await tx`insert into referrals (document_id, idarah_id, extract, created_by) values (${id}, ${iid}, ${extract}, ${who.itsId})`;
          await ev('Referral sent', iid);
        }
        await move(tx, id, { status: ids.length ? 'referrals' : 'to_archive' }, who);
        break;
      }
      case 'send': {
        const onBehalf = input.onBehalf === 'executive_head' ? 'Executive Head' : 'Daeratul Aqeeq office';
        const method = ['Hand delivery (printed)', 'WhatsApp', 'Email', 'Internal circulation'].includes(input.method) ? input.method : 'Hand delivery (printed)';
        const to = doc.on_category === 'idarah' ? doc.on_target : doc.on_category === 'person' ? doc.on_target || 'the person' : 'the office (internal memo)';
        await ev(`Sent to ${to} on behalf of ${onBehalf}`, method);
        if (doc.on_category === 'idarah' && doc.on_target) {
          await tx`insert into referrals (document_id, idarah_id, extract, created_by) values (${id}, ${doc.on_target}, ${doc.subject}, ${who.itsId})`;
          await move(tx, id, { status: 'referrals', sent: tx.json({ to, onBehalf, method, by: who.itsId, at: new Date() }) }, who);
        } else {
          await move(tx, id, { status: 'to_archive', sent: tx.json({ to, onBehalf, method, by: who.itsId, at: new Date() }) }, who);
        }
        break;
      }
      case 'file': {
        const physical = { cabinet: plain(input.cabinet, 40), shelf: plain(input.shelf, 40), box: plain(input.box, 60) };
        if (!physical.cabinet || !physical.shelf || !physical.box) throw new WorkflowError('bad_input', 'Cabinet, shelf and box are all needed');
        await tx`insert into custody_events (document_id, action, actor_its) values (${id}, 'filed', ${who.itsId})`;
        await move(tx, id, { status: 'filed', physical: tx.json(physical), filed_at: new Date() }, who);
        await ev('Filed in DMS', `Cabinet ${physical.cabinet} / Shelf ${physical.shelf} / ${physical.box}`);
        break;
      }
      default:
        throw new WorkflowError('bad_input', 'Unknown action');
    }
    return { ok: true };
  });
}

export async function referralAction(access, referralId, step) {
  const { who, envelope } = access;
  return db().begin(async (tx) => {
    const [ref] = await tx`select * from referrals where id = ${referralId} for update`;
    if (!ref) throw new WorkflowError('not_found', 'Referral not found');
    const cap = step === 'ack' ? 'acknowledge' : 'mark_done';
    if (!can(envelope, 'referral', undefined, { cap, scope: { t: 'idarah', id: ref.idarah_id } })) throw new WorkflowError('forbidden', 'You are not allowed to do this');
    const doc = await lockDoc(tx, ref.document_id);
    if (step === 'ack' && ref.status === 'open') {
      await tx`update referrals set status = 'acknowledged', acknowledged_by = ${who.itsId}, acknowledged_at = now() where id = ${referralId}`;
      await audit(tx, { documentId: doc.id, version: doc.version, event: 'Referral acknowledged', who, remark: ref.idarah_id });
    } else if (step === 'done' && ref.status === 'acknowledged') {
      await tx`update referrals set status = 'done', done_by = ${who.itsId}, done_at = now() where id = ${referralId}`;
      await audit(tx, { documentId: doc.id, version: doc.version, event: 'Referral action taken', who, remark: ref.idarah_id });
      const [{ open }] = await tx`select count(*)::int as open from referrals where document_id = ${doc.id} and status <> 'done'`;
      if (open === 0 && doc.status === 'referrals') {
        await move(tx, doc.id, { status: 'to_archive' }, who);
        await audit(tx, { documentId: doc.id, version: doc.version, event: 'All referrals closed: sent to Records', who: null });
      }
    } else {
      throw new WorkflowError('conflict', 'The referral has moved on. Refresh the page.');
    }
    return { ok: true };
  });
}

export async function addAnnotation(access, id, input) {
  const { who } = access;
  return db().begin(async (tx) => {
    const doc = await lockDoc(tx, id);
    const slots = await loadSlots(tx);
    const refs = await tx`select idarah_id from referrals where document_id = ${id}`;
    if (!canView(access, doc, slots, refs)) throw new WorkflowError('forbidden', 'Not allowed');
    const body = plain(input.body, 2000);
    if (!body) throw new WorkflowError('bad_input', 'Write the annotation first');
    await tx`insert into annotations (document_id, version, quote, body, visibility, author_its, author_name)
             values (${id}, ${doc.version}, ${plain(input.quote, 300) || null}, ${body}, ${input.visibility === 'shared' ? 'shared' : 'internal'}, ${who.itsId}, ${who.name})`;
    await audit(tx, { documentId: id, version: doc.version, event: 'Annotated', who, remark: body });
    return { ok: true };
  });
}

export async function resolveAnnotation(access, id, annotationId) {
  const { who } = access;
  return db().begin(async (tx) => {
    const doc = await lockDoc(tx, id);
    const slots = await loadSlots(tx);
    const refs = await tx`select idarah_id from referrals where document_id = ${id}`;
    if (!canView(access, doc, slots, refs)) throw new WorkflowError('forbidden', 'Not allowed');
    await tx`update annotations set status = 'resolved', resolved_by = ${who.itsId}, resolved_at = now() where id = ${annotationId} and document_id = ${id}`;
    await audit(tx, { documentId: id, version: doc.version, event: 'Annotation resolved', who });
    return { ok: true };
  });
}

export { WorkflowError };
