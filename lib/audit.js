import { createHash } from 'node:crypto';

/**
 * Append one entry to the per-document hash chain. Call inside a transaction (tx).
 * Each entry stores the hash of the one before it, so a change to any past entry is detectable.
 */
export async function audit(tx, { documentId = null, version = null, event, who, remark = null, payload = null }) {
  if (documentId) await tx`select pg_advisory_xact_lock(hashtext(${documentId}::text))`;
  const [prev] = documentId
    ? await tx`select hash from audit_log where document_id = ${documentId} order by id desc limit 1`
    : await tx`select hash from audit_log where document_id is null order by id desc limit 1`;
  const prevHash = prev?.hash || '0'.repeat(64);
  const at = new Date().toISOString();
  const hash = createHash('sha256')
    .update([prevHash, documentId, version, event, who?.itsId, remark, JSON.stringify(payload), at].join('|'))
    .digest('hex');
  await tx`insert into audit_log (document_id, version, event, actor_its, actor_name, remark, payload, prev_hash, hash, created_at)
           values (${documentId}, ${version}, ${event}, ${who?.itsId ?? 'system'}, ${who?.name ?? null}, ${remark}, ${payload ? tx.json(payload) : null}, ${prevHash}, ${hash}, ${at})`;
}

export function bodyHash(subject, html) {
  return createHash('sha256').update(`${subject}\n${html}`).digest('hex');
}
