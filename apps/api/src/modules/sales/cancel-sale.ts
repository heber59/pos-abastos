import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { Pool, PoolClient } from 'pg';
import { fields, found, text } from '../cashier/cashier-http';
import type { StaffPrincipal } from '../staff/staff-principal';

export async function cancellationStatus(db: Pick<Pool, 'query'>, user: StaffPrincipal, id: string) {
  const { rows } = await db.query(
    `SELECT (s.registered_at AT TIME ZONE 'America/Bogota')::date =
                (statement_timestamp() AT TIME ZONE 'America/Bogota')::date AS today,
            EXISTS (SELECT 1 FROM sale_inventory_movements WHERE business_id=$1 AND sale_id=$2
                    AND sale_line=1 AND actor_id=$3) AS own,
            EXISTS (SELECT 1 FROM sale_repayments WHERE business_id=$1 AND sale_id=$2)
              OR EXISTS (SELECT 1 FROM sale_returns WHERE business_id=$1 AND sale_id=$2)
              OR EXISTS (SELECT 1 FROM credit_losses WHERE business_id=$1 AND sale_id=$2) AS adjusted,
            c.actor_id, c.reason, c.registered_at AS at, coalesce(u.login,c.actor_id) AS actor
     FROM sales s LEFT JOIN sale_cancellations c USING (business_id,sale_id)
     LEFT JOIN staff_accounts u ON u.business_id=c.business_id AND u.staff_id=c.actor_id
     WHERE s.business_id=$1 AND s.sale_id=$2`, [user.businessId, id, user.staffId]);
  const row = found(rows[0] ?? null);
  const permitted = user.role === 'administrator' || (row.own && row.today);
  const cancellation = row.actor_id ? { actor: row.actor, at: row.at, reason: row.reason } : null;
  const cancellationBlock = permitted && !cancellation && row.adjusted
    ? 'Esta venta tiene abonos, devoluciones o pérdidas registradas y no se puede cancelar directamente.' : null;
  return { permitted, cancellation, cancellationBlock, canCancel: permitted && !cancellation && !row.adjusted };
}

export async function cancelSale(client: PoolClient, user: StaffPrincipal, id: string, input: unknown) {
  const data = fields(input, ['reason', 'confirmed']);
  if (data.confirmed !== true) throw new RangeError('Confirma que los productos están en el negocio.');
  const reason = text(data.reason).trim();
  if (!reason || reason.length > 500) throw new RangeError('Indica el motivo en hasta 500 caracteres.');
  const scope = [user.businessId, id];
  // Serializar con devoluciones, abonos y cierres antes de leer los ajustes.
  const lock = await client.query(
    'SELECT sale_id FROM sales WHERE business_id=$1 AND sale_id=$2 FOR NO KEY UPDATE', scope);
  found(lock.rows[0] ?? null);
  const state = await cancellationStatus(client, user, id);
  if (!state.permitted) throw new ForbiddenException('Solo puedes cancelar ventas propias del día.');
  if (state.cancellation) return { cancelled: true };
  if (!state.canCancel) throw new ConflictException(state.cancellationBlock ?? 'Revisa la venta.');
  const products = await client.query(
    `SELECT archived_at FROM catalog_products WHERE business_id=$1 AND product_id IN
       (SELECT product_id FROM sale_inventory_movements WHERE business_id=$1 AND sale_id=$2)
     ORDER BY product_id FOR NO KEY UPDATE`, scope);
  if (!products.rowCount || products.rows.some(p => p.archived_at)) {
    throw new ConflictException('Revisa y restaura los productos de la venta antes de cancelar.');
  }
  const values = [...scope, user.staffId, reason];
  await client.query(
    'INSERT INTO sale_cancellations (business_id,sale_id,actor_id,reason) VALUES ($1,$2,$3,$4)', values);
  await client.query(
    `INSERT INTO business_audit (business_id,sale_id,entity_id,actor_id,kind,detail)
     VALUES ($1,$2,$2,$3,'cancelacion','Canceló la venta · ' || $4::text)`, values);
  return { cancelled: true };
}
