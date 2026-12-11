import Link from 'next/link';
import { getAccess } from '@/lib/access';
import { trackerRows } from '@/lib/queries';
import { STATUS, AUTHORITY, PHYSICAL } from '@/lib/workflow';
import Denied from '@/components/Denied';

export const dynamic = 'force-dynamic';

export default async function TrackerPage() {
  const access = await getAccess();
  if (access.status !== 'ok') return <Denied status={access.status} />;
  const rows = await trackerRows(access);
  const days = (d) => Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 864e5));
  return (
    <div>
      <div className="head"><div><h1>File tracker</h1><p className="note">Every file between signatures and archive, and days since it last moved.</p></div></div>
      <div className="board">
        {PHYSICAL.map((s) => {
          const list = rows.filter((r) => r.status === s);
          return (
            <section key={s} className="col" aria-label={STATUS[s]}>
              <h3>{STATUS[s]} <span className="chip">{list.length}</span></h3>
              {list.map((r) => (
                <Link key={r.id} href={`/d/${r.id}`} className="tcard">
                  <b dir="auto">{r.subject}</b>
                  <span className="mono">{r.ref_no || r.temp_no}</span>
                  <span className="note">{days(r.last_moved_at)} day{days(r.last_moved_at) === 1 ? '' : 's'}{r.araz_targets?.length ? ` · to ${AUTHORITY[r.araz_targets[Math.min(r.araz_index, r.araz_targets.length - 1)]]}` : ''}</span>
                </Link>
              ))}
              {!list.length && <p className="note">None</p>}
            </section>
          );
        })}
      </div>
    </div>
  );
}
