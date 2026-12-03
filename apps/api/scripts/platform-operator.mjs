import pg from 'pg';
import { PostgresPlatformOperator } from '../dist/modules/platform/postgres-platform-operator.js';

const args = process.argv.slice(2);
const rotate = args.length === 1 && args[0] === '--rotate';
const login = process.env.POS_PLATFORM_OPERATOR_LOGIN;
const password = process.env.POS_PLATFORM_OPERATOR_PASSWORD;
delete process.env.POS_PLATFORM_OPERATOR_PASSWORD;

if ((args.length > 0 && !rotate) || !login || !password || !process.env.PGHOST || !process.env.PGDATABASE) {
  console.error('Configura las variables del operador y la conexión PostgreSQL. El único argumento opcional es --rotate.');
  process.exitCode = 1;
} else {
  const pool = new pg.Pool({ connectionTimeoutMillis: 5000 });
  try {
    const operator = new PostgresPlatformOperator(pool);
    if (rotate) {
      if (!await operator.rotate(login, password)) throw new Error();
      console.log('Credencial rotada y sesiones anteriores invalidadas');
    } else {
      const created = await operator.bootstrap(login, password);
      console.log(created ? 'Operador de plataforma creado' : 'Ya existe un operador de plataforma');
    }
  } catch {
    console.error('No se pudo completar la operación del operador de plataforma');
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
