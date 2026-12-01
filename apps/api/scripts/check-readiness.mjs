import pg from 'pg';

const database = new pg.Client({ connectionTimeoutMillis: 1500, query_timeout: 1500 });
try {
  const health = await fetch('http://127.0.0.1:3001/health', { signal: AbortSignal.timeout(1500) });
  if (!health.ok) throw new Error('La API no está lista');
  await database.connect();
  await database.query('SELECT 1');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await database.end();
}
