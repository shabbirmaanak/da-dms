import { AUTHORITY, arazTargets } from '@/lib/workflow';
import { Check } from '@/components/icons';

function stages(doc, slots) {
  const s = [{ k: 'draft', l: 'Draft', who: 'Initiator' }, { k: 'hod', l: 'Proof check', who: 'HOD' }];
  if (doc.signers?.length) doc.signers.forEach((id, i) => s.push({ k: 'sig:' + i, l: 'Sign', who: slots[id]?.label || id }));
  else s.push({ k: 'sig:pre', l: 'Sign', who: 'Office signatories' }, { k: 'sig:pre2', l: 'Sign', who: 'Executive Head' });
  const targets = doc.araz_targets?.length ? doc.araz_targets : arazTargets(doc);
  if (doc.doc_type === 'ON' && doc.on_category !== 'sk') {
    s.push({ k: 'send', l: 'Send', who: 'Operations' });
    if (doc.on_category === 'idarah') s.push({ k: 'ref', l: 'Idarah', who: 'Acknowledges' });
  } else if (targets.length) {
    s.push({ k: 'print', l: 'Print', who: 'Araz Karnar Exec.' });
    targets.forEach((t, i) => s.push({ k: 'araz:' + i, l: i < targets.length - 1 ? 'Araz, sign-off' : 'Araz', who: AUTHORITY[t] }));
    s.push({ k: 'jawab', l: 'Record Jawab', who: 'Araz Karnar / Ops' });
    s.push({ k: 'ref', l: 'Referrals', who: 'Idarah, if named' });
  }
  s.push({ k: 'archive', l: 'Archive', who: 'Records' });
  return s;
}

function current(doc) {
  switch (doc.status) {
    case 'draft': case 'returned': return 'draft';
    case 'hod_review': return 'hod';
    case 'signing': return 'sig:' + doc.sign_index;
    case 'to_print': case 'printing': case 'printed': return 'print';
    case 'with_araz': case 'awaiting_jawab': return 'araz:' + doc.araz_index;
    case 'jawab_back': return 'jawab';
    case 'to_send': return 'send';
    case 'referrals': return 'ref';
    case 'to_archive': return 'archive';
    case 'filed': return 'end';
    default: return 'draft';
  }
}

export default function RouteTracker({ doc, slots }) {
  const st = stages(doc, slots);
  const ck = current(doc);
  const ci = ck === 'end' ? st.length : st.findIndex((x) => x.k === ck);
  return (
    <ol className="route" aria-label="Route">
      {st.map((x, i) => {
        const c = i < ci ? 'done' : i === ci ? (doc.status === 'returned' ? 'ret' : 'now') : '';
        return (
          <li key={x.k} className={`stg ${c}`}>
            <span className="dot">{c === 'done' ? <Check className="size-4" /> : i + 1}</span>
            <b>{x.l}</b><span>{x.who}{c === 'now' ? ' · now' : ''}</span>
          </li>
        );
      })}
    </ol>
  );
}
