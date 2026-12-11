'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

// Uses the browser's built-in BarcodeDetector where it exists (Chrome on Android, recent Safari);
// otherwise the typed Project Id is the way in.
export default function ScanBox() {
  const router = useRouter();
  const video = useRef(null);
  const [supported, setSupported] = useState(false);
  const [on, setOn] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => { setSupported(typeof window !== 'undefined' && 'BarcodeDetector' in window); }, []);

  useEffect(() => {
    if (!on) return;
    let stream, raf, stopped = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        video.current.srcObject = stream;
        await video.current.play();
        const det = new window.BarcodeDetector({ formats: ['qr_code'] });
        const tick = async () => {
          if (stopped) return;
          try {
            const codes = await det.detect(video.current);
            const raw = codes[0]?.rawValue;
            if (raw) {
              const u = new URL(raw, window.location.origin);
              const ref = u.searchParams.get('ref');
              if (ref) { stopped = true; router.push(`/scan?ref=${encodeURIComponent(ref)}`); return; }
            }
          } catch {}
          raf = requestAnimationFrame(tick);
        };
        tick();
      } catch {
        setMsg("The camera couldn't start. Type the Project Id instead.");
        setOn(false);
      }
    })();
    return () => { stopped = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); };
  }, [on, router]);

  return (
    <div className="stack">
      {supported && (on
        ? <video ref={video} playsInline muted style={{ width: '100%', borderRadius: 14, background: '#000' }} />
        : <button className="pri" onClick={() => setOn(true)}>Open camera</button>)}
      {msg && <p className="note">{msg}</p>}
      <form className="panel stack" action="/scan" method="get">
        <label className="f">Project Id<input name="ref" placeholder="DA/MNZ/HT/1448/0001" required /></label>
        <button>Open file</button>
      </form>
    </div>
  );
}
