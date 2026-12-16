import type { Pool, PoolClient } from 'pg';
import { multiplyDecimals, readNonNegativeDecimal, readPositiveDecimal, subtractDecimals, writeDecimal } from '../../domain/decimal';
import { validateId } from '../../domain/identifier';
import type { BaseUnit } from '../catalog/product';
import { PostgresProductRepository } from '../catalog/postgres-product-repository';
import type { StaffPrincipal } from '../staff/staff-principal';

type EntryInput = { entryId: string; productId: string; unit: string; quantity: string };
type CorrectionInput = { correctionId: string; quantity: string; reason: string; revision: unknown };
type Entry = Omit<EntryInput, 'unit'> & {
  formatId: string;
  productName: string; formatName: string; revision: number; registeredAt: Date;
};
type Movement = Entry & { baseUnit: BaseUnit; factor: string; actorId: string; reason: string | null };

const entryColumns = `entry_id AS "entryId", product_id AS "productId", product_name AS "productName",
  format_id AS "formatId", format_name AS "formatName", trim_scale(quantity)::text AS quantity,
  revision, registered_at AS "registeredAt"`;
const movementColumns = `${entryColumns}, base_unit AS "baseUnit", trim_scale(factor)::text AS factor,
  actor_id AS "actorId", reason`;
const pageSize = 50;

export class StockEntryConflictError extends Error {}

export class ManualStockService {
  constructor(private readonly database: Pick<Pool, 'query' | 'connect'>) {}

  async list({ businessId, staffId }: StaffPrincipal, after: string | null) {
    const { rows } = await this.database.query<Entry>(
      `SELECT ${entryColumns} FROM (
           SELECT latest.*, initial.registered_at AS initial_registered_at
         FROM manual_stock_movements AS initial
         CROSS JOIN LATERAL (
           SELECT m.* FROM manual_stock_movements AS m
           WHERE m.business_id = initial.business_id AND m.entry_id = initial.entry_id
             AND m.actor_id = initial.actor_id
           ORDER BY m.revision DESC LIMIT 1
         ) AS latest
         WHERE initial.business_id = $1 AND initial.actor_id = $2 AND initial.revision = 1
           AND ($3::text IS NULL OR (initial.registered_at, initial.entry_id) < (
             SELECT registered_at, entry_id FROM manual_stock_movements
             WHERE business_id = $1 AND actor_id = $2 AND entry_id = $3 AND revision = 1
           ))
         ORDER BY initial.registered_at DESC, initial.entry_id DESC LIMIT $4
       ) AS page ORDER BY initial_registered_at DESC, entry_id DESC`,
      [businessId, staffId, after === null ? null : validateId(after), pageSize + 1],
    );
    return { entries: rows.slice(0, pageSize), next: rows.length > pageSize ? rows[pageSize - 1].entryId : null };
  }

  async create({ businessId, staffId }: StaffPrincipal, input: EntryInput) {
    const entryId = validateId(input.entryId);
    const productId = validateId(input.productId);
    const quantity = writeDecimal(readPositiveDecimal(input.quantity, 'Cantidad'));
    return this.transaction(businessId, entryId, async (client) => {
      const previous = await findOperation(client, businessId, entryId);
      if (previous) {
        if (previous.actorId !== staffId || previous.entryId !== entryId || previous.revision !== 1
          || previous.productId !== productId || previous.formatId !== input.unit || previous.quantity !== quantity) {
          throw new StockEntryConflictError('La clave de entrada ya se usó con otros datos');
        }
        return publicEntry(previous);
      }

      const [product] = await new PostgresProductRepository(client).lockProductsForPurchase(businessId, [productId]);
      if (!product) throw new RangeError('El producto no pertenece al negocio');
      const movement = product.captureStock(input.unit, quantity);
      return record(client, businessId, entryId, {
        entryId, actorId: staffId, revision: 1, productId, productName: product.configuration.name,
        formatId: movement.formatId, formatName: movement.formatName, baseUnit: movement.baseUnit,
        factor: movement.factorToBase, quantity, reason: null,
      }, movement.normalizedQuantity);
    });
  }

  async correct({ businessId, staffId }: StaffPrincipal, id: string, input: CorrectionInput) {
    const entryId = validateId(id);
    const operationId = validateId(input.correctionId);
    const newQuantity = readNonNegativeDecimal(input.quantity, 'Cantidad corregida');
    const quantity = writeDecimal(newQuantity);
    const reason = input.reason.trim();
    const revision = input.revision;
    if (!reason) throw new RangeError('Indica el motivo de la corrección');
    if (typeof revision !== 'number' || !Number.isInteger(revision) || revision < 1 || revision >= 2147483647) {
      throw new RangeError('La revisión anterior debe ser un entero positivo válido');
    }

    return this.transaction(businessId, entryId, async (client) => {
      const latest = await client.query<Movement>(
        `SELECT ${movementColumns} FROM manual_stock_movements
         WHERE business_id = $1 AND entry_id = $2 AND actor_id = $3 ORDER BY revision DESC LIMIT 1`,
        [businessId, entryId, staffId],
      );
      const current = latest.rows[0];
      if (!current) return null;
      const previous = await findOperation(client, businessId, operationId);
      if (previous) {
        if (previous.actorId !== staffId || previous.entryId !== entryId || previous.revision !== revision + 1
          || previous.quantity !== quantity || previous.reason !== reason) {
          throw new StockEntryConflictError('La clave de corrección ya se usó con otros datos');
        }
        return publicEntry(previous);
      }
      if (current.revision !== revision) {
        throw new StockEntryConflictError('La entrada cambió. Consulta la cantidad vigente antes de corregirla');
      }

      const active = await new PostgresProductRepository(client).lockProductsForSale(businessId, [current.productId]);
      if (!active.length) throw new StockEntryConflictError('Pide restaurar el producto antes de corregir el stock');
      const difference = subtractDecimals(newQuantity, readNonNegativeDecimal(current.quantity, 'Cantidad anterior'));
      const delta = writeDecimal(multiplyDecimals(difference, readPositiveDecimal(current.factor, 'Factor')));
      const balance = await client.query<{ insufficient: boolean }>(
        `SELECT COALESCE(SUM(quantity), 0) + $4::numeric < 0 AS insufficient
         FROM inventory_quantities WHERE business_id = $1 AND product_id = $2 AND base_unit = $3`,
        [businessId, current.productId, current.baseUnit, delta],
      );
      if (balance.rows[0].insufficient) {
        throw new StockEntryConflictError('La corrección dejaría las existencias por debajo de cero');
      }
      return record(client, businessId, operationId, { ...current, revision: revision + 1, quantity, reason }, delta);
    });
  }

  private async transaction<T>(businessId: string, entryId: string, perform: (client: PoolClient) => Promise<T>) {
    const client = await this.database.connect();
    let discardConnection = false;
    try {
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))', [businessId, 'stock:' + entryId]);
      const result = await perform(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch {
        discardConnection = true;
      }
      throw error;
    } finally {
      client.release(discardConnection);
    }
  }
}

async function findOperation(client: PoolClient, businessId: string, operationId: string) {
  const { rows } = await client.query<Movement>(
    `SELECT ${movementColumns} FROM manual_stock_movements WHERE business_id = $1 AND operation_id = $2`,
    [businessId, operationId],
  );
  return rows[0];
}

async function record(client: PoolClient, businessId: string, operationId: string, movement: Omit<Movement, 'registeredAt'>, delta: string) {
  const { entryId, actorId, revision, productId, productName, formatId, formatName, baseUnit, factor, quantity, reason } = movement;
  const { rows } = await client.query<Entry>(
    `INSERT INTO manual_stock_movements (
       business_id, operation_id, entry_id, actor_id, revision, product_id, product_name,
       format_id, format_name, base_unit, factor, quantity, reason, delta
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
     RETURNING ${entryColumns}`,
    [businessId, operationId, entryId, actorId, revision, productId, productName,
      formatId, formatName, baseUnit, factor, quantity, reason, delta],
  );
  return rows[0];
}

function publicEntry({ entryId, productId, productName, formatId, formatName, quantity, revision, registeredAt }: Movement): Entry {
  return { entryId, productId, productName, formatId, formatName, quantity, revision, registeredAt };
}
