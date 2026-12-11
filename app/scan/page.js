import { redirect } from 'next/navigation';
import { getAccess } from '@/lib/access';
import { findByRef } from '@/lib/queries';
import Denied from '@/components/Denied';
import ScanBox from '@/components/ScanBox';

export const dynamic = 'force-dynamic';

// The QR on every printed file opens /scan?ref=<Project Id>.
export default async function ScanPage({ searchParams }) {
  const access = await getAccess();
  if (access.status !== 'ok') return <Denied status={access.status} />;
  const { ref } = await searchParams;
  let missing = false;
  if (ref) {
    const id = await findByRef(String(ref).trim());
    if (id) redirect(`/d/${id}`);
    missing = true;
  }
  return (
    <div className="stack" style={{ maxWidth: 560 }}>
      <div className="head"><div><h1>Scan QR</h1><p className="note">Point the camera at the QR printed on the file, or type its Project Id.</p></div></div>
      {missing && <p className="banner">No file has the Project Id {String(ref)}.</p>}
      <ScanBox />
    </div>
  );
}
