import type { Pool, PoolClient } from 'pg';
import type { StaffPrincipal } from '../modules/staff/staff-principal';

// Los repositorios sin actor en su tabla usan la sesión ya verificada.
// El ajuste es local a la transacción y nunca se hereda al reutilizar la conexión.
export async function auditedWrite<T>(
  database: Pool, principal: StaffPrincipal, write: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await database.connect();
  let discard = false;
  try {
    await client.query('BEGIN');
    await client.query("SELECT set_config('pos.actor_id', $1, true)", [principal.staffId]);
    const result = await write(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      discard = true;
    }
    throw error;
  } finally {
    client.release(discard);
  }
}
