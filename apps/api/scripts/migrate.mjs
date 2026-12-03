import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import pg from 'pg';

const migrations = new URL('../src/database/migrations/', import.meta.url);
const database = new pg.Client({ connectionTimeoutMillis: 10000 });

try {
  await database.connect();
  // La sesión conserva el bloqueo entre las transacciones de cada migración.
  await database.query('SELECT pg_advisory_lock(1347375873)');
  await database.query(`CREATE TABLE IF NOT EXISTS public.pos_schema_migrations (
    filename text PRIMARY KEY,
    sha256 text NOT NULL,
    applied_at timestamptz NOT NULL DEFAULT clock_timestamp()
  )`);
  const filenames = (await readdir(migrations))
    .filter((filename) => /^\d{3}-[a-z0-9-]+\.sql$/.test(filename))
    .sort();
  if (filenames.length === 0) throw new Error('No se encontraron migraciones SQL');
  const numbers = filenames.map((filename) => filename.slice(0, 3));
  if (new Set(numbers).size !== numbers.length) {
    throw new Error('Hay números de migración duplicados');
  }

  const { rows } = await database.query(
    'SELECT filename, sha256 FROM public.pos_schema_migrations ORDER BY filename COLLATE "C"',
  );
  for (const [index, { filename }] of rows.entries()) {
    if (filenames[index] !== filename) {
      throw new Error(`El historial aplicado diverge en ${filename}; se esperaba ${filenames[index] ?? 'el fin del historial'}`);
    }
  }

  const files = [];
  for (const [index, filename] of filenames.entries()) {
    const sql = (await readFile(new URL(filename, migrations), 'utf8')).replaceAll('\r\n', '\n');
    const checksum = createHash('sha256').update(sql).digest('hex');
    if (index < rows.length && rows[index].sha256 !== checksum) {
      throw new Error(`Cambió una migración aplicada: ${filename}`);
    }
    if (index >= rows.length) files.push({ filename, sql, checksum });
  }

  for (const { filename, sql, checksum } of files) {
    await database.query('BEGIN');
    try {
      await database.query('SET LOCAL search_path TO public');
      await database.query(sql);
      await database.query(
        'INSERT INTO public.pos_schema_migrations (filename, sha256) VALUES ($1, $2)',
        [filename, checksum],
      );
      await database.query('COMMIT');
    } catch (error) {
      await database.query('ROLLBACK');
      throw new Error(`Falló ${filename}: ${error.message}`, { cause: error });
    }
    console.log(`Aplicada ${filename}`);
  }
  console.log('Migraciones al día');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await database.end();
}
