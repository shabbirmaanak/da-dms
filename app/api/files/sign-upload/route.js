import { randomUUID } from 'node:crypto';
import { getAccess } from '@/lib/access';
import { documentDetail } from '@/lib/queries';
import { ACTIONS, loadSlots } from '@/lib/workflow';
import { signedUpload, MAX_UPLOAD, UPLOAD_TYPES } from '@/lib/r2';

export const dynamic = 'force-dynamic';

// Returns a 5-minute signed PUT link for a Jawab scan, after checking the person may record it.
export async function POST(req) {
  const access = await getAccess();
  if (access.status === 'unauthenticated') return Response.json({ error: 'not_authenticated' }, { status: 401 });
  if (access.status !== 'ok') return Response.json({ error: 'unreadable', message: "Couldn't check your access with DA Core" }, { status: 503 });
  const { documentId, contentType, size } = await req.json().catch(() => ({}));
  const d = documentId ? await documentDetail(documentId) : null;
  if (!d) return Response.json({ error: 'not_found' }, { status: 404 });
  const slots = await loadSlots();
  if (d.doc.status !== 'jawab_back' || !ACTIONS.record_jawab.allowed(access, d.doc, slots)) return Response.json({ error: 'forbidden' }, { status: 403 });
  if (!UPLOAD_TYPES.includes(contentType) || !(size > 0 && size <= MAX_UPLOAD)) return Response.json({ error: 'bad_file', message: 'Photo or PDF up to 15 MB' }, { status: 400 });
  const ext = contentType === 'application/pdf' ? 'pdf' : contentType.split('/')[1];
  const key = `jawab/${documentId}/${randomUUID()}.${ext}`;
  const url = await signedUpload(key, contentType);
  if (!url) return Response.json({ error: 'storage_not_configured', message: 'File storage is not set up yet (R2 keys missing).' }, { status: 503 });
  return Response.json({ url, key });
}
