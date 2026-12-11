import { getAccess } from '@/lib/access';
import { inbox } from '@/lib/queries';
import DocList from '@/components/DocList';
import Denied from '@/components/Denied';

export const dynamic = 'force-dynamic';

export default async function InboxPage() {
  const access = await getAccess();
  if (access.status !== 'ok') return <Denied status={access.status} />;
  const { waiting, mine, slots } = await inbox(access);
  return (
    <div className="stack" style={{ gap: 24 }}>
      <div className="head">
        <div>
          <h1>Inbox</h1>
          <p className="note">Files waiting for you, from the rights DA Core gives your account. Oldest first.</p>
        </div>
      </div>
      <DocList docs={waiting} slots={slots} empty="Nothing is waiting for you right now." />
      <section className="stack">
        <h2>My drafts and returns</h2>
        <DocList docs={mine} slots={slots} empty="No drafts. Start one from New draft." />
      </section>
    </div>
  );
}
