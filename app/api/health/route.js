import { sql } from '@/lib/db';

export const dynamic = 'force-dynamic'; // never cache

export async function GET() {
  try {
    if (!sql) throw new Error('no database');
    await sql`select 1`;
    return Response.json({ status: 'ok', database: 'connected' });
  } catch {
    return Response.json({ status: 'error', database: 'unreachable' }, { status: 503 });
  }
}
