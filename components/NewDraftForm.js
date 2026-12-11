'use client';
import { useState, useTransition } from 'react';

export default function NewDraftForm({ tpl, idarahs, onCats, create }) {
  const [cat, setCat] = useState('internal');
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const isON = tpl.doc_type === 'ON';
  return (
    <form className="panel stack" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const fields = Object.fromEntries((tpl.fields || []).map((k) => [k, f.get(`field:${k}`) || '']));
      start(async () => {
        const r = await create({
          templateId: tpl.id, subject: f.get('subject'), deptCode: f.get('deptCode'), form: f.get('form'),
          onCategory: f.get('onCategory'), onTarget: f.get('onTarget'), fields,
        });
        if (r?.error) setError(r.error);
      });
    }}>
      <label className="f">Subject (prints in the box at top left)<input name="subject" dir="auto" required /></label>
      {!isON && (
        <label className="f">Addressed with
          <select name="form" defaultValue="taslimaat">
            <option value="taslimaat">Taslimaat (red): to Saadat Kiram, غب التسليمات السامية</option>
            <option value="sajadaat">Sajadaat (green): to Saadat Kiram, then Hazrat Imamiyah, غب السجدات العبودية</option>
          </select>
        </label>
      )}
      {isON && (
        <>
          <label className="f">Sent to
            <select name="onCategory" value={cat} onChange={(e) => setCat(e.target.value)}>
              {Object.entries(onCats).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          {cat === 'idarah' && (
            <label className="f">Which Idarah<select name="onTarget">{idarahs.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select></label>
          )}
          {cat === 'person' && <label className="f">Name and position of the person<input name="onTarget" dir="auto" required /></label>}
        </>
      )}
      <label className="f">Department code (used in the Project Id)<input name="deptCode" defaultValue="HQ" maxLength={12} style={{ textTransform: 'uppercase' }} /></label>
      {(tpl.fields || []).map((k) => (
        <label key={k} className="f">{k}<input name={`field:${k}`} dir="auto" inputMode={k === 'Amount' ? 'numeric' : undefined} /></label>
      ))}
      {error && <p className="err" role="alert">{error}</p>}
      <div className="row"><button className="pri" disabled={pending}>{pending ? 'Creating…' : 'Create draft and open the letterhead'}</button></div>
    </form>
  );
}
