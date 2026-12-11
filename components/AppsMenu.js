'use client';
import { useEffect, useRef, useState } from 'react';
import { Apps, ChevronDown } from '@/components/icons';

// One Apps menu that looks the same in every fleet app (FLEET-APP Part C).
export default function AppsMenu({ data, moduleKey, coreUrl }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, []);
  const apps = data?.apps || null;
  return (
    <div className="apps" ref={ref}>
      <button type="button" className="apps-btn" aria-haspopup="true" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Apps className="size-5" /><span className="apps-label-desk">Apps</span><span className="apps-label-phone">Your apps</span><ChevronDown className="size-4 apps-chev" />
      </button>
      {open && (
        <div className="apps-pop" role="menu">
          <div className="apps-h">Your apps</div>
          {apps ? (
            apps.map((a) => (
              <a key={a.key || a.url} className="apps-row" role="menuitem" href={a.url}>
                <span className="badge-n" aria-hidden>{a.name.slice(0, 1)}</span>
                <span>{a.name}</span>
                {a.key === moduleKey && <span className="here">You're here</span>}
                {String(a.status).toLowerCase() === 'beta' && <span className="beta">Beta</span>}
              </a>
            ))
          ) : (
            <>
              <a className="apps-row" role="menuitem" href={coreUrl}><span className="badge-n" aria-hidden>D</span><span>DA Core</span></a>
              <p className="note" style={{ margin: '8px 12px' }}>Couldn't load your apps. Try again in a minute.</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
