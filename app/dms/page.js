import Link from 'next/link';
import { getAccess, typesAllowed } from '@/lib/access';
import { dmsSearch } from '@/lib/queries';
import { TYPES, AUTHORITY } from '@/lib/workflow';
import { shortTime } from '@/lib/hijri';
import Denied from '@/components/Denied';

export const dynamic = 'force-dynamic';

export default async function RecordsPage({ searchParams }) {
  const access = await getAccess();
  if (access.status !== 'ok') return <Denied status={access.status} />;
  const types = typesAllowed(access.envelope, 'dms', 'view');
  if (!types.length) return <Denied what="Records" />;
  const { q = '', type = '' } = await searchParams;
  const rows = await dmsSearch(access, q, type);
  return (
    <div className="stack">
      <div className="head"><div><h1>Records</h1><p className="note">Filed documents: the signed copy, the Jawab and where the paper is kept.</p></div></div>
      <form className="row" action="/dms" method="get">
        <input name="q" defaultValue={q} placeholder="Search Project Id, subject, text or Jawab" style={{ flex: '1 1 260px' }} aria-label="Search" />
        <select name="type" defaultValue={type} aria-label="Type" style={{ width: 'auto' }}>
          <option value="">All types</option>{types.map((t) => <option key={t} value={t}>{TYPES[t]}</option>)}
        </select>
        <button>Search</button>
      </form>
      <div className="card scroll">
        <table>
          <thead><tr><th>Project Id</th><th>Subject</th><th>Type</th><th>Jawab</th><th>Filed</th><th>Paper</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="mono"><Link href={`/d/${r.id}`}>{r.ref_no}</Link></td>
                <td dir="auto">{r.subject}</td>
                <td>{TYPES[r.doc_type]}{r.araz_targets?.length ? <span className="note"> · {r.araz_targets.map((t) => AUTHORITY[t]).join(', ')}</span> : null}</td>
                <td>{r.jawab_type || '—'}</td>
                <td>{r.filed_at ? shortTime(r.filed_at) : ''}</td>
                <td>{r.physical ? `${r.physical.cabinet} / ${r.physical.shelf} / ${r.physical.box}` : ''}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={6} className="empty">No records match.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
