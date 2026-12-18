import { ConflictException } from '@nestjs/common';
import type { Pool, PoolClient } from 'pg';
import { fields, found, text } from '../cashier/cashier-http';
import type { StaffPrincipal } from '../staff/staff-principal';

async function status(db: Pick<Pool, 'query'>, business: string, id: string) {
  const { rows } = await db.query(
    `WITH day AS (SELECT (statement_timestamp() AT TIME ZONE 'America/Bogota')::date AS today)
     SELECT p.purchase_date=day.today AND (p.registered_at AT TIME ZONE 'America/Bogota')::date=day.today AS today,
            p.paid_amount > 0 AS paid,
            EXISTS (SELECT 1 FROM business_loan_repayments r
                    WHERE r.business_id=l.business_id AND r.loan_id=l.loan_id)
              OR EXISTS (SELECT 1 FROM loan_adjustments a
                    WHERE a.business_id=l.business_id AND a.loan_id=l.loan_id) AS adjusted,
            EXISTS (
              SELECT 1 FROM inventory_movements m WHERE m.business_id=$1 AND m.purchase_id=$2
              GROUP BY m.product_id,m.base_unit
              HAVING sum(m.quantity) > coalesce((
                SELECT sum(q.quantity) FROM inventory_quantities q WHERE q.business_id=$1
                AND q.product_id=m.product_id AND q.base_unit=m.base_unit),0)
            ) AS insufficient,
            c.registered_at AS at, c.reason, coalesce(u.login,c.actor_id) AS actor
     FROM purchases p CROSS JOIN day
     LEFT JOIN business_loans l ON l.business_id=p.business_id AND l.purchase_id=p.purchase_id
     LEFT JOIN purchase_cancellations c ON c.business_id=p.business_id AND c.purchase_id=p.purchase_id
     LEFT JOIN staff_accounts u ON u.business_id=c.business_id AND u.staff_id=c.actor_id
     WHERE p.business_id=$1 AND p.purchase_id=$2`, [business, id]);
  const row = found(rows[0] ?? null);
  const cancellation = row.at ? { actor: row.actor, at: row.at, reason: row.reason } : null;
  const cancellationBlock = cancellation ? null
    : !row.today ? 'Solo se pueden cancelar compras del día registradas hoy (hora de Colombia).'
    : row.adjusted ? 'La compra tiene abonos o ajustes registrados.'
    : row.insufficient ? 'No hay existencias suficientes para retirar la cantidad comprada.'
    : null;
  return { cancellation, cancellationBlock, paid: row.paid };
}

export async function purchaseCancellationStatus(db: Pool, business: string, id: string) {
  const { cancellation, cancellationBlock } = await status(db, business, id);
  return { cancellation, cancellationBlock };
}

export async function cancelPurchase(client: PoolClient, user: StaffPrincipal, id: string, input: unknown) {
  const data = fields(input, ['reason', 'paymentConfirmed']);
  const reason = text(data.reason).trim();
  if (!reason || reason.length > 500) throw new RangeError('Indica el motivo en hasta 500 caracteres.');
  if (data.paymentConfirmed !== undefined && typeof data.paymentConfirmed !== 'boolean') {
    throw new RangeError('Confirma el estado del pago.');
  }
  // Mismo bloqueo que pedidos y abonos. Las ventas y los traslados bloquean los productos en orden.
  const key = [user.businessId, id];
  await client.query('SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))', [user.businessId, 'loan:' + id]);
  const locked = await client.query(
    `SELECT product_id FROM catalog_products WHERE business_id=$1 AND product_id IN
       (SELECT product_id FROM inventory_movements WHERE business_id=$1 AND purchase_id=$2)
     ORDER BY product_id FOR NO KEY UPDATE`, key);
  const state = await status(client, user.businessId, id);
  if (state.cancellation) return state.cancellation;
  if (state.cancellationBlock) throw new ConflictException(state.cancellationBlock);
  if (!locked.rowCount) throw new ConflictException('La compra no tiene entradas de inventario.');
  if (state.paid && data.paymentConfirmed !== true) {
    throw new RangeError('Confirma que recuperaste el dinero o que el pago nunca se realizó.');
  }
  const values = [...key, user.staffId, reason];
  const inserted = await client.query(
    `INSERT INTO purchase_cancellations (business_id,purchase_id,actor_id,reason,payment_confirmed,registered_at)
     SELECT business_id,purchase_id,$3,$4,$5,statement_timestamp() FROM purchases
     WHERE business_id=$1 AND purchase_id=$2
       AND purchase_date=(statement_timestamp() AT TIME ZONE 'America/Bogota')::date`,
    [...values, data.paymentConfirmed === true]);
  if (!inserted.rowCount) throw new ConflictException('El día de la compra ya finalizó.');
  await client.query(
    `INSERT INTO business_audit (business_id,entity_id,actor_id,kind,detail)
     VALUES ($1,$2,$3,'cancelacion','Canceló la compra · ' || $4::text)`, values);
  return (await status(client, user.businessId, id)).cancellation;
}
