import './letter.css';
import { cleanBody } from '@/lib/sanitize';
import { hijriArabic, gregorianLong } from '@/lib/hijri';
import { TYPES } from '@/lib/workflow';

function marked(html, notes) {
  let h = cleanBody(html);
  for (const n of notes || []) {
    const q = String(n.quote || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    if (q && h.includes(q)) h = h.replace(q, `<mark>${q}</mark>`);
  }
  return h;
}

function SigRow({ sigs }) {
  if (!sigs?.length) return null;
  return (
    <div className="sigrow">
      {sigs.map((s) => (
        <div className="sig1" dir="ltr" key={s.id}>
          <span className="scr">{s.signer_name || s.signer_its}</span>
          {s.slot_label} · {new Date(s.created_at).toLocaleDateString('en-GB')}<br />
          <span dir="rtl">{hijriArabic(s.created_at)}</span> · verify {s.code}
        </div>
      ))}
    </div>
  );
}

/**
 * The document on its real letterhead. `bodySlot` replaces the body when the drafter is editing.
 * `qrSvg` is printed bottom right once the Project Id exists.
 */
export default function Letter({ doc, sigs, notes, bodySlot, qrSvg }) {
  const date = doc.submitted_at || doc.created_at;
  const body = bodySlot || <div className="bd" dir="auto" dangerouslySetInnerHTML={{ __html: marked(doc.body_html, notes) }} />;
  const initials = doc.initiator_initials || '';
  const qr = qrSvg ? <div className="abs qr" dangerouslySetInnerHTML={{ __html: qrSvg }} /> : null;

  if (doc.doc_type === 'ON') {
    return (
      <div className="sheet">
        <article className="a4 on">
          <img className="abs on-head" src="/lh/officenote-head.png" alt="Daeratul Aqeeq" />
          <div className="abs on-title">OFFICE NOTE</div>
          <div className="on-body">
            <div className="on-meta"><span>Ref: {doc.ref_no || doc.temp_no}</span><span>{gregorianLong(date)}</span></div>
            <p><b>Subject:</b> <span dir="auto">{doc.subject}</span></p>
            {body}
            <SigRow sigs={sigs} />
          </div>
          <img className="abs on-flower" src="/lh/officenote-flower.png" alt="" />
          <div className="abs initials">{initials}</div>
          {qr}
        </article>
      </div>
    );
  }
  const f = doc.form || 'taslimaat';
  return (
    <div className="sheet">
      <article className={`a4 ${f}`}>
        <img className="abs lh-head" src={`/lh/${f}-${doc.doc_type}.png`} alt={`${TYPES[doc.doc_type]} letterhead`} />
        <div className="abs namebox"><b dir="auto" id="namebox-subject">{doc.subject || '…'}</b><span>Project Id:<br />{doc.ref_no || 'issued on submit'}</span></div>
        <div className="lbody" dir="rtl">
          <p className="open">{f === 'sajadaat' ? 'غب السجدات العبودية' : 'غب التسليمات السامية'}<br />ادبا عرض كھ</p>
          {body}
          <SigRow sigs={sigs} />
        </div>
        {f === 'sajadaat' && (
          <div className="abs sigpanel" dir="rtl">
            <span className="lbl">عبد والد الجميع <sup>ط ع</sup></span>
            <div className="tm"><span className="tmt">التوقيع المبارك</span></div>
            <span className="lbl">عبد والده والد الجميع <sup>ط ع</sup></span>
          </div>
        )}
        <div className="abs datebox"><span dir="rtl">{hijriArabic(date)}</span><br /><small>{gregorianLong(date)}</small></div>
        <div className="abs initials">{initials}</div>
        {qr}
      </article>
    </div>
  );
}
