import Link from 'next/link';
import { TYPES, STATUS, AUTHORITY } from '@/lib/workflow';

export function waitingFor(doc, slots) {
  switch (doc.status) {
    case 'draft': case 'returned': return 'Initiator';
    case 'hod_review': return 'HOD';
    case 'signing': return slots?.[doc.signers[doc.sign_index]]?.label || 'Signatory';
    case 'to_print': return 'Araz Karnar Executive';
    case 'printing': return doc.print_by === 'initiator' ? 'Initiator (printing)' : 'Operations (printing)';
    case 'printed': case 'with_araz': case 'awaiting_jawab': return 'Araz Karnar';
    case 'jawab_back': return 'Araz Karnar / Operations';
    case 'to_send': return 'Operations';
    case 'referrals': return 'Idarah';
    case 'to_archive': return 'Records';
    default: return 'Filed';
  }
}

export default function DocList({ docs, slots, empty }) {
  if (!docs.length) return <div className="card empty">{empty}</div>;
  return (
    <div className="card list">
      {docs.map((d) => (
        <Link key={d.id} href={`/d/${d.id}`} className="drow">
          <span className={`chip ${d.doc_type}`}>{TYPES[d.doc_type]}</span>
          <span>
            <b>{d.subject || '(no subject yet)'}</b>
            <span className="note">{d.ref_no || d.temp_no} · with {waitingFor(d, slots)}{d.araz_targets?.length && ['with_araz', 'awaiting_jawab'].includes(d.status) ? ` · Araz to ${AUTHORITY[d.araz_targets[d.araz_index]]}` : ''}</span>
          </span>
          <span className={`st ${d.status}`}>{STATUS[d.status]}</span>
        </Link>
      ))}
    </div>
  );
}
