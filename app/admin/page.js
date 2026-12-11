import { getAccess, can } from '@/lib/access';
import { db } from '@/lib/db';
import { TYPES } from '@/lib/workflow';
import Denied from '@/components/Denied';
import { InlineSave } from '@/components/AdminForms';
import { saveSlot, saveRule, addIdarah } from './actions';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const access = await getAccess();
  if (access.status !== 'ok') return <Denied status={access.status} />;
  const canMatrix = can(access.envelope, 'matrix', 'view');
  const canTpl = can(access.envelope, 'template', 'view');
  if (!canMatrix && !canTpl) return <Denied what="templates and the authority matrix" />;
  const edit = can(access.envelope, 'matrix', 'edit');
  const sql = db();
  const [slots, rules, tpls, idarahs] = await Promise.all([
    sql`select * from signing_slots order by sort, id`,
    sql`select m.*, t.name as template_name from matrix_rules m left join templates t on t.id = m.template_id order by m.doc_type, (m.template_id is null), m.sort`,
    sql`select * from templates order by doc_type, name`,
    sql`select * from idarahs where active order by name`,
  ]);
  const money = (n) => (n == null ? '' : `₹${Number(n).toLocaleString('en-IN')}`);
  return (
    <div className="stack" style={{ gap: 28 }}>
      <div className="head"><div><h1>Templates and authority matrix</h1><p className="note">Placeholder values until DA's matrix is entered. Who may sign at all is granted in DA Core (Office signatures → Approve and sign); the seats below decide the order.</p></div></div>
      {canMatrix && (
        <>
          <section className="panel stack">
            <h2>Signing seats</h2>
            <p className="note">ITS IDs of the people who sit in each seat, separated by commas. The Executive Head always signs last.</p>
            {slots.map((s) => (
              <div key={s.id} className="stack" style={{ gap: 4 }}>
                <b>{s.label} <span className="mono note">{s.id}</span></b>
                <InlineSave initial={(s.its_ids || []).join(', ')} action={saveSlot.bind(null, s.id)} label={`${s.label} ITS IDs`} placeholder="ITS IDs" disabled={!edit} />
              </div>
            ))}
          </section>
          <section className="panel stack">
            <h2>Who signs what</h2>
            <p className="note">HOD proof check comes first on every document. Seats in order, by seat id; the Executive Head is added at the end automatically. The first matching row wins.</p>
            <div className="scroll"><table>
              <thead><tr><th>Type</th><th>Template</th><th>Amount</th><th>Seats in order</th></tr></thead>
              <tbody>
                {rules.map((r) => (
                  <tr key={r.id}>
                    <td>{TYPES[r.doc_type]}</td>
                    <td>{r.template_name || 'Any'}</td>
                    <td>{r.min_amount || r.max_amount ? `${money(r.min_amount) || '0'} – ${money(r.max_amount) || 'any'}` : 'Any'}</td>
                    <td><InlineSave initial={(r.slots || []).join(', ')} action={saveRule.bind(null, r.id)} label="Seats in order" placeholder="none: Executive Head only" disabled={!edit} /></td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </section>
          <section className="panel stack">
            <h2>Idarahs</h2>
            <p className="note">Referrals and Office Notes can be sent to these. Idarah contacts are granted Idarah referrals in DA Core, scoped to their Idarah.</p>
            <ul style={{ margin: 0 }}>{idarahs.map((i) => <li key={i.id}>{i.name} <span className="mono note">{i.id}</span></li>)}</ul>
            {edit && <InlineSave initial="" action={addIdarah} label="New Idarah name" placeholder="Add an Idarah" />}
          </section>
        </>
      )}
      {canTpl && (
        <section className="panel stack">
          <h2>Templates</h2>
          <div className="scroll"><table>
            <thead><tr><th>Type</th><th>Name</th><th>Fields</th><th>Version</th></tr></thead>
            <tbody>{tpls.map((t) => <tr key={t.id}><td>{TYPES[t.doc_type]}</td><td>{t.name}</td><td>{(t.fields || []).join(', ')}</td><td>{t.version}</td></tr>)}</tbody>
          </table></div>
          <p className="note">Template editing on screen comes next; for now templates change by migration.</p>
        </section>
      )}
    </div>
  );
}
