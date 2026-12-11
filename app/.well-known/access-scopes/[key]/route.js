// Scope values for the dimensions this app publishes. Not public: gated by proxy.js.
import { idarahList } from '@/lib/queries';

export const dynamic = 'force-dynamic';

const DOC_TYPES = [
  { id: 'IST', label: 'Istirshad' },
  { id: 'MNZ', label: 'Manzoori' },
  { id: 'RPT', label: 'Report' },
  { id: 'ON', label: 'Office Note' },
];

export async function GET(_req, { params }) {
  const { key } = await params;
  if (key === 'doc_type') return Response.json({ values: DOC_TYPES }, { headers: { 'cache-control': 'private, no-store' } });
  if (key === 'idarah') {
    const rows = await idarahList();
    return Response.json({ values: rows.map((r) => ({ id: r.id, label: r.name })) }, { headers: { 'cache-control': 'private, no-store' } });
  }
  return Response.json({ error: 'unknown_dimension' }, { status: 404 });
}
