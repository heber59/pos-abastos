import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { PostgresConnection } from '../../database/postgres-connection';
import { fields, optionalText, text } from '../cashier/cashier-http';
import { PostgresProductRepository } from '../catalog/postgres-product-repository';
import { validEmail } from '../email/smtp';
import { insertPurchase } from '../inventory/postgres-inventory-repository';
import { capturePurchase } from '../purchases/purchase';
import type { StaffPrincipal } from '../staff/staff-principal';
import { readPositiveDecimal, writeDecimal } from '../../domain/decimal';
import { validateId } from '../../domain/identifier';

export async function supplier(db: PostgresConnection, user: StaffPrincipal, body: unknown) {
  const input = fields(body, ['name','documentNumber','email','contact']);
  const name = text(input.name).trim();
  const doc = text(input.documentNumber).trim();
  const email = text(input.email).trim();
  const contact = optionalText(input.contact)?.trim() || null;
  if (!name || name.length > 128 || !/^[\p{L}\p{Nd}]{1,128}$/u.test(doc)
      || !validEmail(email) || (contact && contact.length > 128)) throw new RangeError('Revisa los datos del proveedor');
  const result = await db.query(`WITH added AS (
    INSERT INTO suppliers (business_id,supplier_id,name,document_number,email,contact)
    VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING RETURNING *
  ) INSERT INTO business_audit (business_id,actor_id,kind,entity_id,detail)
    SELECT business_id,$7,'proveedor',supplier_id,'Registró proveedor · ' || name FROM added RETURNING entity_id AS id`,
    [user.businessId,randomUUID(),name,doc,email,contact,user.staffId]);
  if (!result.rowCount) throw new ConflictException('Ya existe un proveedor con esa identificación');
  return result.rows[0];
}

function positive(value: unknown) {
  const amount = writeDecimal(readPositiveDecimal(text(value), 'Cantidad o costo'));
  if (!/^\d{1,18}(?:\.\d{1,12})?$/.test(amount)) throw new RangeError('Importe fuera del rango admitido');
  return amount;
}

async function capture(client: PoolClient, business: string, order: { date: string; dueDate: string; line: { productId: string; unit: string; loss?: string; destination?: string } }, quantity: string, lineCost: string) {
  const [product] = await new PostgresProductRepository(client)
    .lockProductsForPurchase(business, [order.line.productId]);
  if (!product) throw new RangeError('Producto no disponible en este negocio');
  return capturePurchase({ date: order.date, dueDate: order.dueDate, paidAmount: '0',
    lines: [{ product, quantity, unit: order.line.unit, lineCost, loss: order.line.loss, destination: order.line.destination }] });
}

export async function processOrder(db: PostgresConnection, user: StaffPrincipal, action: 'create'|'receive'|'close',
  body: unknown, key?: string) {
  const input = fields(body, action === 'create' ? ['purchaseId','supplierId','line','date','dueDate','received']
    : action === 'receive' ? ['quantity','reason','loss','destination'] : ['kind','reason']);
  const id = validateId(key ?? text(input.purchaseId));
  if (id.length > 128) throw new RangeError('Referencia demasiado larga');
  const { businessId: business, staffId: actor } = user;
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))',[business,'loan:' + id]);
    if (action === 'create') {
      const item = fields(input.line,['productId','unit','quantity','lineCost','loss','destination']);
      if (input.received !== true && item.loss !== undefined) {
        throw new RangeError('Indica la merma al recibir la mercancía');
      }
      const line = { productId: text(item.productId), unit: text(item.unit), quantity: positive(item.quantity),
        ...(item.loss !== undefined && { loss: text(item.loss), destination: optionalText(item.destination) }),
        lineCost: positive(item.lineCost), immediate: input.received === true };
      const date = text(input.date), dueDate = text(input.dueDate);
      await capture(client,business,{ line,date,dueDate },line.quantity,line.lineCost);
      if (dueDate < date) throw new RangeError('Revisa el vencimiento');
      const args = [business,id,actor,text(input.supplierId),line.lineCost,date,dueDate,line];
      const inserted = await client.query(`INSERT INTO business_loans
        (business_id,loan_id,actor_id,supplier_id,amount,loan_date,due_date,order_line,purchase_id,direction,counterparty,reference)
        SELECT $1,$2,$3,$4,$5,$6,$7,$8,$2,'received',name || ' · ' || document_number,'Compra de stock'
        FROM suppliers WHERE business_id=$1 AND supplier_id=$4
        AND NOT EXISTS (SELECT 1 FROM purchases WHERE business_id=$1 AND purchase_id=$2)
        ON CONFLICT DO NOTHING`,args);
      if (!inserted.rowCount) {
        const prior = await client.query(`SELECT 1 FROM business_loans WHERE business_id=$1 AND loan_id=$2
          AND actor_id=$3 AND supplier_id=$4 AND amount=$5 AND loan_date=$6 AND due_date=$7 AND order_line=$8`,args);
        if (!prior.rowCount) throw new ConflictException('Revisa el proveedor o la referencia del pedido');
      }
      if (!inserted.rowCount || !line.immediate) {
        await client.query('COMMIT');
        return { id };
      }
    }
    const { rows: [order] } = await client.query(`SELECT order_line AS line,received,remaining::text,
      to_char(loan_date,'YYYY-MM-DD') AS date,to_char(due_date,'YYYY-MM-DD') AS "dueDate"
      FROM loan_state WHERE business_id=$1 AND loan_id=$2 AND purchase_id IS NOT NULL`,[business,id]);
    if (!order) throw new NotFoundException();
    if (Number(order.remaining) <= 0) throw new ConflictException('Esta cuenta está cerrada');
    const adjust = async (kind: string, amount: string) => {
      const reason = text(input.reason).trim();
      if (!reason || reason.length > 240) throw new RangeError('Explica el motivo en un máximo de 240 caracteres');
      await client.query(`INSERT INTO loan_adjustments (business_id,loan_id,actor_id,kind,amount,reason)
        VALUES ($1,$2,$3,$4,$5,$6)`,[business,id,actor,kind,amount,reason]);
      const label = kind === 'short' ? 'Entrega parcial' : kind === 'loss' ? 'Pérdida' : 'Pedido no recibido';
      await client.query(`INSERT INTO business_audit (business_id,actor_id,kind,entity_id,detail)
        VALUES ($1,$2,'cartera',$3,$4)`,[business,actor,id,label + ' · $' + amount + ' · ' + reason]);
    };
    if (action === 'close') {
      if (input.kind !== (order.received ? 'loss' : 'missing')) throw new ConflictException('Revisa la recepción');
      await adjust(text(input.kind),order.remaining);
    } else {
      if (order.received) throw new ConflictException('Esta mercancía ya ingresó');
      const line = order.line;
      const quantity = action === 'create' ? line.quantity : positive(input.quantity);
      const { rows: [price] } = await client.query(`SELECT trim_scale(cost)::text AS cost,
        trim_scale($3::numeric-cost)::text AS difference FROM
        (SELECT round($3::numeric*$1::numeric/$2::numeric,12) AS cost WHERE $1::numeric <= $2::numeric) p`,
        [quantity,line.quantity,line.lineCost]);
      if (!price || price.cost === '0') throw new RangeError('Revisa la cantidad recibida');
      // La merma se mide sobre la entrega real, incluso en pedidos antiguos.
      const delivery = action === 'receive' ? {
        ...order, line: { ...line, loss: optionalText(input.loss), destination: optionalText(input.destination) },
      } : order;
      const purchase = await capture(client,business,delivery,quantity,price.cost);
      if (quantity !== line.quantity) await adjust('short',price.difference);
      await insertPurchase(client,business,id,actor,purchase);
    }
    await client.query('COMMIT');
    return { id };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
