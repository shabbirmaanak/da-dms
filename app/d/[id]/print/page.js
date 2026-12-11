import { notFound } from 'next/navigation';
import { getAccess } from '@/lib/access';
import { documentDetail } from '@/lib/queries';
import { canView, loadSlots } from '@/lib/workflow';
import Letter from '@/components/Letter';
import Denied from '@/components/Denied';
import PrintButton from '@/components/PrintButton';
import { qrFor } from '@/lib/qr';

export const dynamic = 'force-dynamic';

// The A4 print copy: the signed letter with its QR code, nothing else.
export default async function PrintPage({ params }) {
  const access = await getAccess();
  if (access.status !== 'ok') return <Denied status={access.status} />;
  const { id } = await params;
  const d = await documentDetail(id);
  if (!d) notFound();
  if (!canView(access, d.doc, await loadSlots(), d.refs)) return <Denied what="this document" />;
  if (['draft', 'returned', 'hod_review', 'signing'].includes(d.doc.status)) return <Denied what="the print copy until every signature is in" />;
  const qrSvg = d.doc.ref_no ? await qrFor(d.doc.ref_no) : null;
  return (
    <div style={{ maxWidth: 820, margin: '0 auto' }}>
      <div className="no-print row" style={{ marginBottom: 12 }}><PrintButton /><span className="note">Print on A4 with no margins. The QR code links back to this file.</span></div>
      <Letter doc={d.doc} sigs={d.sigs} notes={[]} qrSvg={qrSvg} />
    </div>
  );
}
