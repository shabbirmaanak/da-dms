'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';

export function InlineSave({ initial, action, label, placeholder, disabled }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [msg, setMsg] = useState('');
  const [pending, start] = useTransition();
  return (
    <form className="row" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await action(v); setMsg(r?.error || 'Saved'); router.refresh(); }); }}>
      <input value={v} onChange={(e) => setV(e.target.value)} aria-label={label} placeholder={placeholder} disabled={disabled} style={{ flex: '1 1 240px' }} />
      {!disabled && <button disabled={pending}>Save</button>}
      {msg && <span className="note">{msg}</span>}
    </form>
  );
}
