import postgres from 'postgres';

// SSL follows the connection string (FLEET-APP B6): apps on the server talk to its
// Postgres over the private Docker network without SSL; hosted databases use ?sslmode=require.
function sslFromUrl(url) {
  try {
    const mode = new URL(url).searchParams.get('sslmode');
    return mode && mode !== 'disable' ? 'require' : false;
  } catch {
    return 'require';
  }
}

const url = process.env.DATABASE_URL;

const globalForDb = globalThis;
export const sql =
  globalForDb.__murasalaatSql ||
  (url
    ? postgres(url, {
        ssl: sslFromUrl(url),
        max: Number(process.env.DB_POOL_MAX) || 10, // connections per worker process
        idle_timeout: 30,
        connect_timeout: 15,
        onnotice: () => {},
      })
    : null);
if (url) globalForDb.__murasalaatSql = sql;

export function db() {
  if (!sql) throw new Error('DATABASE_URL is not set');
  return sql;
}
