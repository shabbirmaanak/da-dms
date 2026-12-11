// What this app can be granted (FLEET-APP Part D §5). Public, no sign-in, no redirect.
// Bump `revision` whenever this changes, then press "Refresh manifest" in DA Core.
export const dynamic = 'force-dynamic';

const docType = { key: 'doc_type', label: 'Document type', source: 'self', selfEndpoint: '/.well-known/access-scopes/doc_type' };
const idarah = { key: 'idarah', label: 'Idarah', source: 'self', selfEndpoint: '/.well-known/access-scopes/idarah' };

const manifest = {
  manifestVersion: 1,
  module: process.env.MODULE_KEY || 'murasalaat',
  revision: '1',
  generated: '2026-12-10T00:00:00Z',
  name: { en: 'Murasalaat', ar: 'مراسلات' },
  resources: [
    { key: 'document', part: 'drafting', label: 'Drafts and documents', description: 'Draft Istirshad, Manzoori, Report and Office Note documents on the letterhead, edit your own drafts and submit them to the HOD. Scope by document type.', vced: ['view', 'create', 'edit', 'delete'] },
    { key: 'template', part: 'drafting', label: 'Templates', description: 'Create and change the templates drafters start from.', vced: ['view', 'create', 'edit', 'delete'] },
    { key: 'review', part: 'approvals', label: 'HOD proof check', description: 'Proof-check submitted documents, clear them for signatures or return them with editorial notes. Scope by document type.', vced: ['view'],
      capabilities: [{ key: 'clear_for_signing', label: 'Clear for signatures' }, { key: 'return_with_notes', label: 'Return with editorial notes' }] },
    { key: 'signature', part: 'approvals', label: 'Office signatures', description: 'Sign documents in your signing seat (set in the authority matrix), or ask for edits. Scope by document type.', vced: ['view'],
      capabilities: [{ key: 'sign', label: 'Approve and sign' }, { key: 'request_edits', label: 'Ask for edits' }] },
    { key: 'matrix', part: 'approvals', label: 'Authority matrix', description: 'Who signs which document, in which order, and who holds each signing seat.', vced: ['view', 'edit'] },
    { key: 'araz', part: 'araz', label: 'Print, custody and sending', description: 'Print or assign printing, record each hand-over by QR scan, track Araz, and send Office Notes on behalf of the office. Scope by document type.', vced: ['view'],
      capabilities: [
        { key: 'assign_print', label: 'Print or assign printing' },
        { key: 'mark_printed', label: 'Mark printed and handed over' },
        { key: 'record_custody', label: 'Record hand-overs and Araz (QR scans)' },
        { key: 'send_office_note', label: 'Send Office Notes on behalf of the office' },
      ] },
    { key: 'jawab', part: 'araz', label: 'Jawab', description: 'Record the Jawab: photo of the annotated page, type, summary and Idarah referrals. Scope by document type.', vced: ['view', 'create'] },
    { key: 'referral', part: 'araz', label: 'Idarah referrals', description: 'See referrals sent to an Idarah, acknowledge them and mark action taken. Scope by Idarah.', vced: ['view'],
      capabilities: [{ key: 'acknowledge', label: 'Acknowledge a referral' }, { key: 'mark_done', label: 'Mark action taken' }] },
    { key: 'dms', part: 'records', label: 'Records and archive', description: 'Search filed documents and file the paper copy with its shelf location. Scope by document type.', vced: ['view'],
      capabilities: [{ key: 'file_record', label: 'File a document in the archive' }] },
  ],
  scopeDimensions: [docType, idarah],
};

export function GET() {
  return Response.json(manifest, { headers: { 'cache-control': 'public, max-age=300' } });
}
