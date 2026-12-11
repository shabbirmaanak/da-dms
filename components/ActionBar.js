'use client';
import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';

const JAWAB_TYPES = ['Approved', 'Approved with conditions', 'Not approved', 'Guidance given', 'Deferred / come again', 'Direct reply given'];
const METHODS = ['Hand delivery (printed)', 'WhatsApp', 'Email', 'Internal circulation'];

async function uploadJawab(docId, file) {
  const r = await fetch('/api/files/sign-upload', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ documentId: docId, contentType: file.type, size: file.size }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.message || 'Upload refused');
  const put = await fetch(j.url, { method: 'PUT', headers: { 'content-type': file.type }, body: file });
  if (!put.ok) throw new Error('Upload failed');
  return { fileKey: j.key, fileType: file.type, fileSize: file.size };
}

export default function ActionBar({ docId, actions, act, idarahs, printHref, sendTo }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null);
  const dlg = useRef(null);

  const run = (key, input) => start(async () => {
    setError('');
    const r = await act(docId, key, input);
    if (r?.error) setError(r.error);
    else { dlg.current?.close(); setOpen(null); router.refresh(); }
  });

  const click = (a) => {
    if (!a.input && !a.confirm) return run(a.key, {});
    setOpen(a); setError('');
    setTimeout(() => dlg.current?.showModal(), 0);
  };

  const submit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const a = open;
    const input = Object.fromEntries([...f.entries()].filter(([k]) => k !== 'idarahIds' && k !== 'file'));
    if (a.input === 'jawab') {
      input.idarahIds = f.getAll('idarahIds');
      const file = f.get('file');
      if (file && file.size) {
        try { Object.assign(input, await uploadJawab(docId, file)); }
        catch (err) { setError(`${err.message}. You can save the Jawab without the photo and add it later.`); return; }
      }
    }
    run(a.key, input);
  };

  if (!actions.length && !printHref) return null;
  return (
    <div className="no-print" style={{ marginTop: 16 }}>
      <div className="row">
        {actions.map((a) => (
          <button key={a.key} className={a.tone} disabled={pending} onClick={() => click(a)}>{a.label}</button>
        ))}
        {printHref && <a className="btn" href={printHref} target="_blank" rel="noreferrer">Open print copy</a>}
      </div>
      {error && !open && <p className="err" role="alert">{error}</p>}
      <dialog ref={dlg} onClose={() => setOpen(null)}>
        {open && (
          <form className="stack" onSubmit={submit}>
            <h2>{open.label}</h2>
            {open.confirm && <p className="note" style={{ margin: 0 }}>{open.confirm}</p>}
            {(open.input === 'remark' || open.input === 'remark_required') && (
              <label className="f">{open.input === 'remark_required' ? 'Remark (required)' : 'Remark (optional)'}
                <textarea name="remark" rows={4} dir="auto" required={open.input === 'remark_required'} />
              </label>
            )}
            {open.input === 'print_to' && (
              <label className="f">Who prints and hands over the file?
                <select name="printTo"><option value="ops">Operations team</option><option value="initiator">The initiator</option></select>
              </label>
            )}
            {open.input === 'jawab' && (
              <>
                <label className="f">Photo or scan of the annotated page
                  <input type="file" name="file" accept="image/*,application/pdf" capture="environment" />
                </label>
                <label className="f">Jawab type
                  <select name="jawabType">{JAWAB_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
                </label>
                <label className="f">Summary of the annotation (typed)
                  <textarea name="summary" rows={3} dir="auto" required />
                </label>
                <fieldset className="panel" style={{ padding: 10 }}>
                  <legend className="note">Idarahs named in the annotation (optional)</legend>
                  {idarahs.map((i) => (
                    <label key={i.id} className="row" style={{ minHeight: 36 }}><input type="checkbox" name="idarahIds" value={i.id} style={{ width: 'auto', minHeight: 'auto' }} /> {i.name}</label>
                  ))}
                  <textarea name="extract" rows={2} dir="auto" placeholder="What to inform or collaborate on (sent to each Idarah ticked)" />
                </fieldset>
              </>
            )}
            {open.input === 'send' && (
              <>
                <p className="note" style={{ margin: 0 }}>To: {sendTo}</p>
                <label className="f">On behalf of
                  <select name="onBehalf"><option value="office">Daeratul Aqeeq office</option><option value="executive_head">Executive Head</option></select>
                </label>
                <label className="f">How
                  <select name="method">{METHODS.map((m) => <option key={m}>{m}</option>)}</select>
                </label>
              </>
            )}
            {open.input === 'physical' && (
              <>
                <p className="note" style={{ margin: 0 }}>The scan, signed copy and log are filed in Records. Record where the paper goes.</p>
                <label className="f">Cabinet<input name="cabinet" required /></label>
                <label className="f">Shelf<input name="shelf" required /></label>
                <label className="f">Box / file number<input name="box" required /></label>
              </>
            )}
            {error && <p className="err" role="alert">{error}</p>}
            <div className="row">
              <button type="button" onClick={() => dlg.current?.close()}>Cancel</button>
              <button type="submit" className="pri" disabled={pending}>{pending ? 'Working…' : 'Confirm'}</button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}
