'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';

export function NoteForm({ docId, annotate }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState('');
  return (
    <form className="stack" onSubmit={(e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const f = Object.fromEntries(new FormData(form));
      start(async () => {
        const r = await annotate(docId, f);
        if (r?.error) setError(r.error); else { setError(''); form.reset(); router.refresh(); }
      });
    }}>
      <label className="f">Words to pin to (copied from the document)<input name="quote" dir="auto" placeholder="e.g. estimated cost" /></label>
      <label className="f">Annotation<textarea name="body" rows={3} dir="auto" required /></label>
      <select name="visibility" aria-label="Visibility"><option value="internal">Internal</option><option value="shared">Shared</option></select>
      {error && <p className="err">{error}</p>}
      <button className="pri" disabled={pending}>Add annotation</button>
    </form>
  );
}

export function SmallAction({ label, run }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState('');
  return (
    <>
      <button style={{ minHeight: 32, padding: '0 10px', fontSize: 13 }} disabled={pending} onClick={() => start(async () => {
        const r = await run();
        if (r?.error) setError(r.error); else router.refresh();
      })}>{label}</button>
      {error && <span className="err"> {error}</span>}
    </>
  );
}
