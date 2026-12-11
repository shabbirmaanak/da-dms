import { sql } from '@/lib/db';
import * as m001 from '@/migrations/001_init.js';
import * as m002 from '@/migrations/002_seed.js';

// Every migration file in /migrations, in order. Add new ones to the end of this list.
const MIGRATIONS = [m001, m002];

/** Runs pending migrations once, under an advisory lock so workers don't race. */
export async function migrate() {
  if (!sql) return;
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(724411)`;
    await tx`create table if not exists schema_migrations (name text primary key, run_at timestamptz not null default now())`;
    const done = new Set((await tx`select name from schema_migrations`).map((r) => r.name));
    for (const m of MIGRATIONS) {
      if (done.has(m.name)) continue;
      await tx.unsafe(m.sql);
      await tx`insert into schema_migrations (name) values (${m.name})`;
      console.log(`[migrate] applied ${m.name}`);
    }
  });
}
