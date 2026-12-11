import Link from 'next/link';
import { notFound } from 'next/navigation';
import { qrFor } from '@/lib/qr';
import { getAccess, can } from '@/lib/access';
import { documentDetail, idarahList } from '@/lib/queries';
import { availableActions, canView, loadSlots, TYPES, STATUS, ON_CATS, AUTHORITY } from '@/lib/workflow';
import { shortTime, hijriArabic } from '@/lib/hijri';
import Letter from '@/components/Letter';
import RouteTracker from '@/components/RouteTracker';
import DraftEditor from '@/components/DraftEditor';
import ActionBar from '@/components/ActionBar';
import { NoteForm, SmallAction } from '@/components/SidePanel';
import Denied from '@/components/Denied';
import { act, save, annotate, resolveNote, referralStep } from './actions';

export const dynamic = 'force-dynamic';

export default async function DocumentPage({ params, searchParams }) {
  const access = await getAccess();
  if (access.status !== 'ok') return <Denied status={access.status} />;
  const { id } = await params;
  const { tab = 'doc' } = await searchParams;
  const d = await documentDetail(id);
  if (!d) notFound();
  const slots = await loadSlots();
  if (!canView(access, d.doc, slots, d.refs)) return <Denied what="this document" />;
  const { doc } = d;
  const me = access.who.itsId;
  const editable = ['draft', 'returned'].includes(doc.status) && doc.initiator_its === me && can(access.envelope, 'document', 'edit', { scope: { t: 'doc_type', id: doc.doc_type } });
  const actions = availableActions(access, doc, slots);
  const idarahs = await idarahList();
  const qrSvg = doc.ref_no ? await qrFor(doc.ref_no) : null;
  const printable = ['to_print', 'printing', 'printed', 'with_araz', 'awaiting_jawab', 'jawab_back', 'to_send', 'referrals', 'to_archive', 'filed'].includes(doc.status);
  const idarahName = (iid) => idarahs.find((i) => i.id === iid)?.name || iid;
  const sendTo = doc.on_category === 'idarah' ? idarahName(doc.on_target) : doc.on_category === 'person' ? doc.on_target || 'the person' : 'the office (internal memo)';
  const tabs = [['doc', 'Document'], ['log', `Log (${d.log.length})`]];

  return (
    <div>
      <p className="no-print"><Link href="/">← Inbox</Link></p>
      <div className="head">
        <div>
          <div className="row"><span className={`chip ${doc.doc_type}`}>{TYPES[doc.doc_type]}</span><span className={`st ${doc.status}`}>{STATUS[doc.status]}</span><span className="mono note">{doc.ref_no || doc.temp_no} · v{doc.version}</span></div>
          <h1 style={{ marginTop: 8 }} dir="auto">{doc.subject || '(no subject yet)'}</h1>
        </div>
      </div>
      <RouteTracker doc={doc} slots={slots} />
      <nav className="tabs no-print" aria-label="Document sections">
        {tabs.map(([k, l]) => <Link key={k} href={`/d/${id}?tab=${k}`} aria-current={tab === k ? 'page' : undefined}>{l}</Link>)}
      </nav>

      {tab === 'log' ? (
        <div className="panel">
          <p className="note">Append-only. Each entry carries the hash of the one before it, so a change to any past entry breaks the chain.</p>
          <ol className="tl">
            {d.log.map((e) => (
              <li key={e.id}>
                <span>{shortTime(e.created_at)}<br /><span className="note" dir="rtl">{hijriArabic(e.created_at)}</span></span>
                <span><b>{e.event}</b> · {e.actor_name || e.actor_its} · v{e.version}{e.remark ? <><br /><span className="note" dir="auto">“{e.remark}”</span></> : null}</span>
                <span className="h">#{e.hash.slice(0, 8)}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <div className="docgrid">
          <div>
            {editable && <DraftEditor docId={doc.id} initialHtml={doc.body_html} initialSubject={doc.subject} save={save} />}
            <Letter doc={doc} sigs={d.sigs} notes={d.notes} qrSvg={qrSvg} bodySlot={editable ? <div id="editor-slot" /> : null} />
            <ActionBar docId={doc.id} actions={actions} act={act} idarahs={idarahs} sendTo={sendTo} printHref={printable ? `/d/${doc.id}/print` : null} />
          </div>
          <aside className="stack no-print">
            <div className="panel">
              <h3>Details</h3>
              <dl className="fields">
                {Object.entries(doc.fields || {}).filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd dir="auto">{v}</dd></div>)}
                <div><dt>Template</dt><dd>{d.tpl?.name}</dd></div>
                {doc.doc_type === 'ON'
                  ? <div><dt>Sent to</dt><dd>{ON_CATS[doc.on_category]}{doc.on_category === 'idarah' ? `: ${idarahName(doc.on_target)}` : doc.on_category === 'person' ? `: ${doc.on_target || ''}` : ''}</dd></div>
                  : <div><dt>Letterhead</dt><dd>{doc.form === 'sajadaat' ? 'Sajadaat, to Hazrat Imamiyah' : 'Taslimaat, to Saadat Kiram'}</dd></div>}
              </dl>
            </div>
            {d.jawab && (
              <div className="panel">
                <h3>Jawab</h3>
                <div className="ann"><b>{d.jawab.jawab_type}</b> · {AUTHORITY[d.jawab.authority] || ''}<br /><span dir="auto">{d.jawab.summary}</span>
                  <div className="who">Recorded {shortTime(d.jawab.created_at)}{d.jawab.file_key ? <> · <a href={`/api/files/${doc.id}?f=jawab`} target="_blank" rel="noreferrer">Open scan</a></> : ' · no scan attached'}</div>
                </div>
              </div>
            )}
            {d.refs.length > 0 && (
              <div className="panel">
                <h3>Referrals</h3>
                {d.refs.map((r) => {
                  const scope = { t: 'idarah', id: r.idarah_id };
                  return (
                    <div className="ann" key={r.id}><b>{r.idarah_name}</b><br /><span dir="auto">{r.extract}</span>
                      <div className="who">{r.status === 'open' ? 'Open' : r.status === 'acknowledged' ? 'Acknowledged' : 'Action taken'}{' '}
                        {r.status === 'open' && can(access.envelope, 'referral', undefined, { cap: 'acknowledge', scope }) && <SmallAction label="Acknowledge" run={referralStep.bind(null, doc.id, r.id, 'ack')} />}
                        {r.status === 'acknowledged' && can(access.envelope, 'referral', undefined, { cap: 'mark_done', scope }) && <SmallAction label="Action taken" run={referralStep.bind(null, doc.id, r.id, 'done')} />}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {doc.sent && <div className="panel"><h3>Sent</h3><p style={{ margin: 0 }}>To {doc.sent.to} on behalf of {doc.sent.onBehalf} · {doc.sent.method}</p></div>}
            {doc.physical && <div className="panel"><h3>Paper file</h3><p style={{ margin: 0 }}>Cabinet {doc.physical.cabinet} · Shelf {doc.physical.shelf} · {doc.physical.box}</p></div>}
            <div className="panel">
              <h3>Annotations</h3>
              {d.notes.length === 0 && <p className="note">No annotations yet.</p>}
              {d.notes.map((n) => (
                <div className="ann" key={n.id}>{n.quote && <q dir="auto">{n.quote}</q>}<span dir="auto">{n.body}</span>
                  <div className="who">{n.author_name || n.author_its} · {n.visibility} · {n.status} {n.status === 'open' && <SmallAction label="Resolve" run={resolveNote.bind(null, doc.id, n.id)} />}</div>
                </div>
              ))}
              <NoteForm docId={doc.id} annotate={annotate} />
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
