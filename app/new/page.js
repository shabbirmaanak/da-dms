import Link from 'next/link';
import { getAccess, typesAllowed } from '@/lib/access';
import { templatesFor } from '@/lib/queries';
import { TYPES } from '@/lib/workflow';
import Denied from '@/components/Denied';

export const dynamic = 'force-dynamic';

export default async function NewPage() {
  const access = await getAccess();
  if (access.status !== 'ok') return <Denied status={access.status} />;
  if (!typesAllowed(access.envelope, 'document', 'create').length) return <Denied what="drafting documents" />;
  const tpls = await templatesFor(access);
  const groups = ['MNZ', 'IST', 'RPT', 'ON'].map((t) => [t, tpls.filter((x) => x.doc_type === t)]).filter(([, l]) => l.length);
  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="head"><div><h1>New draft</h1><p className="note">Choose the job. You'll type the whole document on the letterhead next.</p></div></div>
      {groups.map(([t, list]) => (
        <section key={t} className="stack">
          <h2>{TYPES[t]}</h2>
          <div className="cards">
            {list.map((x) => (
              <Link key={x.id} href={`/new/${x.id}`} className="tcardx">
                <span className={`chip ${x.doc_type}`}>{TYPES[x.doc_type]}</span>
                <b style={{ display: 'block', margin: '8px 0 4px' }}>{x.name}</b>
                <span className="note">{(x.fields || []).join(', ')}</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
