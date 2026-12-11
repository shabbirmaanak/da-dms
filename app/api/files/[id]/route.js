import { getAccess } from '@/lib/access';
import { documentDetail } from '@/lib/queries';
import { canView, loadSlots } from '@/lib/workflow';
import { signedDownload } from '@/lib/r2';

export const dynamic = 'force-dynamic';

// /api/files/<documentId>?f=jawab  -> short-lived signed link to the Jawab scan, after a rights check.
export async function GET(req, { params }) {
  const access = await getAccess();
  if (access.status === 'unauthenticated') return Response.json({ error: 'not_authenticated' }, { status: 401 });
  if (access.status !== 'ok') return Response.json({ error: 'unreadable' }, { status: 503 });
  const { id } = await params;
  const d = await documentDetail(id);
  if (!d) return Response.json({ error: 'not_found' }, { status: 404 });
  if (!canView(access, d.doc, await loadSlots(), d.refs)) return Response.json({ error: 'forbidden' }, { status: 403 });
  const key = d.jawab?.file_key;
  if (!key) return Response.json({ error: 'not_found' }, { status: 404 });
  const url = await signedDownload(key);
  if (!url) return Response.json({ error: 'storage_not_configured' }, { status: 503 });
  return Response.redirect(url, 302);
}
