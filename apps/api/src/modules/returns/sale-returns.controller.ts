import { Body, ConflictException, Controller, ForbiddenException, Get, Header, Headers, Param, Post } from '@nestjs/common';
import type { Pool, PoolClient } from 'pg';
import { PostgresConnection } from '../../database/postgres-connection';
import { auditedWrite } from '../../database/audited-write';
import { validateId } from '../../domain/identifier';
import { readNonNegativeDecimal, writeDecimal } from '../../domain/decimal';
import { requireStaffSession } from '../staff/http-staff-session';
import { PostgresStaffSessionRepository } from '../staff/postgres-staff-session-repository';
import { cashierOperation, fields, found, text } from '../cashier/cashier-http';

@Controller('caja/ventas/:id/devoluciones')
export class SaleReturnsController {
  private readonly sessions: PostgresStaffSessionRepository;

  constructor(private readonly database: PostgresConnection) {
    this.sessions = new PostgresStaffSessionRepository(database);
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  async history(@Headers('authorization') auth: unknown, @Param('id') id: string) {
    const { principal } = await requireStaffSession(this.sessions, auth, 'sales');
    return cashierOperation(() => returnHistory(this.database, principal.businessId, validateId(id)));
  }

  @Post()
  async register(@Headers('authorization') auth: unknown, @Param('id') id: string, @Body() body: unknown) {
    const { principal } = await requireStaffSession(this.sessions, auth, 'sales');
    if (principal.role !== 'administrator') throw new ForbiddenException('Se requiere un administrador');
    return cashierOperation(() => auditedWrite(this.database, principal,
      client => recordReturn(client, principal.businessId, principal.staffId, validateId(id), body)));
  }
}

export async function returnHistory(database: Pick<Pool, 'query'>, businessId: string, id: string) {
  const { rows } = await database.query(
    `SELECT net_total::text AS total, pending::text, r.return_id AS id, r.sale_line::int AS line,
            r.registered_at AS date, r.quantity::text, r.reason, r.restock, r.discount::text,
            r.replacement::text, r.loss::text, r.credit_reduction::text AS credit,
            (r.discount - r.credit_reduction)::text AS refund
     FROM sale_net_totals LEFT JOIN sale_returns r USING (business_id, sale_id)
     WHERE business_id = $1 AND sale_id = $2 ORDER BY r.registered_at, r.return_id`, [businessId, id],
  );
  const { total, pending } = found(rows[0] ?? null);
  return { total, pending, notes: rows.filter(row => row.id) };
}

function decimal(value: unknown, name: string) {
  if (typeof value !== 'string' || !/^\d{1,18}(?:\.\d{1,12})?$/.test(value)) {
    throw new RangeError('Revisa el valor de ' + name);
  }
  return writeDecimal(readNonNegativeDecimal(value, name));
}

export async function recordReturn(
  client: PoolClient, businessId: string, actor: string, saleId: string, input: unknown,
) {
  const data = fields(input, ['id', 'line', 'quantity', 'replacement', 'discount', 'restock', 'reason', 'loss']);
  const id = text(data.id);
  const reason = text(data.reason).trim();
  if (!reason || reason.length > 500) throw new RangeError('Explica el motivo de la devolución en hasta 500 caracteres.');
  if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)
    || typeof data.restock !== 'boolean' || !Number.isSafeInteger(data.line)) throw new RangeError('Revisa la devolución.');
  const quantity = decimal(data.quantity, 'cantidad devuelta');
  const discount = decimal(data.discount, 'descuento');
  const replacement = decimal(data.replacement, 'cantidad entregada');
  const loss = decimal(data.loss, 'pérdida');
  if (quantity === '0' || (discount === '0') === (replacement === '0')) {
    throw new RangeError('Indica la cantidad devuelta y elige descuento o entrega de producto.');
  }

  // Mismo bloqueo que los abonos. Leer los acumulados en una sentencia posterior.
  const scope = [businessId, saleId];
  const locked = await client.query(
    'SELECT sale_id FROM sales WHERE business_id = $1 AND sale_id = $2 FOR NO KEY UPDATE', scope,
  );
  found(locked.rows[0] ?? null);
  if ((await client.query('SELECT 1 FROM sale_cancellations WHERE business_id=$1 AND sale_id=$2', scope)).rowCount)
    throw new ConflictException('Esta venta ya fue cancelada.');
  const values = [...scope, id, actor, data.line, quantity, data.restock, discount, replacement, loss, reason];
  const previous = await client.query(
    `SELECT (sale_id, actor_id, sale_line, quantity, restock, discount, replacement, loss, reason)
          = ($2::text, $4::text, $5::bigint, $6::numeric, $7::boolean, $8::numeric, $9::numeric, $10::numeric, $11::text) AS matches
     FROM sale_returns WHERE business_id = $1 AND return_id = $3`, values,
  );
  if (previous.rowCount) {
    if (!previous.rows[0].matches) throw new ConflictException('La operación ya se usó con otros datos.');
    return { id };
  }
  const result = await client.query(
    `SELECT m.product_id, n.pending::text,
            m.quantity >= $4::numeric + COALESCE(sum(r.quantity), 0) AS enough,
            n.net_total >= $5::numeric AND (s.lines -> (m.sale_line::int - 1) ->> 'lineTotal')::numeric
               >= $5::numeric + COALESCE(sum(r.discount), 0) AS valid_discount
     FROM sale_inventory_movements m JOIN sales s USING (business_id, sale_id)
     JOIN sale_net_totals n USING (business_id, sale_id)
     LEFT JOIN sale_returns r USING (business_id, sale_id, sale_line)
     WHERE m.business_id = $1 AND m.sale_id = $2 AND m.sale_line = $3
     GROUP BY m.product_id, n.pending, n.net_total, m.quantity, s.lines, m.sale_line`,
    [...scope, data.line, quantity, discount],
  );
  const line = found(result.rows[0] ?? null);
  if (!line.enough) throw new RangeError('La devolución supera la cantidad vendida disponible.');
  if (!line.valid_discount) throw new RangeError('El descuento supera el valor restante del producto.');
  const product = await client.query(
    'SELECT archived_at FROM catalog_products WHERE business_id = $1 AND product_id = $2 FOR NO KEY UPDATE',
    [businessId, line.product_id]);
  if (product.rows[0].archived_at && (data.restock || replacement !== '0')) {
    throw new ConflictException('Restaura el producto en Productos antes de mover existencias.');
  }
  await client.query(
    `INSERT INTO sale_returns (business_id, sale_id, return_id, actor_id, sale_line, quantity, restock,
         discount, replacement, loss, reason, credit_reduction)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,LEAST($8::numeric, $12::numeric))`,
    [...values, line.pending],
  );
  const stock = await client.query(
    'SELECT sum(quantity) < 0 AS negative FROM inventory_quantities WHERE business_id = $1 AND product_id = $2',
    [businessId, line.product_id],
  );
  if (stock.rows[0].negative) throw new ConflictException('No hay stock suficiente para entregar esa cantidad.');
  const detail = discount === '0' ? 'Reposición de producto' : 'Descuento de $' + discount;
  await client.query(
    `INSERT INTO business_audit (business_id, actor_id, kind, entity_id, sale_id, product_id, detail)
     VALUES ($1,$2,'devolucion',$3,$4,$5,$6)`,
    [businessId, actor, id, saleId, line.product_id, detail + ' · ' + reason],
  );
  return { id };
}
