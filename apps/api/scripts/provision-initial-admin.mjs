import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import pg from 'pg';
import { PostgresStaffCredentials } from '../dist/modules/staff/postgres-staff-credentials.js';

async function readPassword() {
  const terminal = Boolean(process.stdin.isTTY);
  if (terminal) process.stderr.write('Contraseña inicial (entrada oculta): ');
  const input = createInterface({
    input: process.stdin,
    output: new Writable({ write(_chunk, _encoding, done) { done(); } }),
    terminal,
    crlfDelay: Infinity,
  });
  try {
    for await (const line of input) return line;
    throw new Error('Falta la contraseña por entrada estándar');
  } finally {
    input.close();
    if (terminal) process.stderr.write('\n');
  }
}

const [businessId, login, ...extra] = process.argv.slice(2);
if (!businessId || !login || extra.length > 0 || !process.env.PGHOST || !process.env.PGDATABASE) {
  console.error('Uso: node scripts/provision-initial-admin.mjs NEGOCIO USUARIO con PGHOST y PGDATABASE configurados');
  process.exitCode = 1;
} else {
  const pool = new pg.Pool({ connectionTimeoutMillis: 5000 });
  try {
    const password = await readPassword();
    await new PostgresStaffCredentials(pool).provisionInitialAdministrator(businessId, login, password);
    console.log('Administrador inicial creado');
  } catch {
    console.error('No se pudo crear el administrador inicial. Revisa los datos y la conexión.');
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
