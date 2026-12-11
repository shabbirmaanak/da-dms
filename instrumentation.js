// Runs once when each server process starts: apply pending database migrations.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  if (!process.env.DATABASE_URL) return;
  try {
    const { migrate } = await import('./lib/migrate.js');
    await migrate();
  } catch (e) {
    console.error('[migrate] failed', e);
  }
}
