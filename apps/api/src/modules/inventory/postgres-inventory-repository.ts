import type { Pool } from 'pg';
import { recordConfirmation } from '../../database/confirmation-audit';
import { readDate } from '../../domain/calendar-date';
import { validateId } from '../../domain/identifier';
import type { BaseUnit, ProductConfiguration } from '../catalog/product';
import { PostgresProductRepository } from '../catalog/postgres-product-repository';
import {
  PostgresPurchaseRepository,
  type StoredPurchase,
} from '../purchases/postgres-purchase-repository';
import type { Purchase } from '../purchases/purchase';

export type ProductBalance = {
  readonly productId: string;
  readonly baseUnit: BaseUnit;
  readonly quantity: string;
};

type InventoryMovementType = 'purchase-entry';

export type MovementFilters = {
  readonly from?: string;
  readonly to?: string;
  readonly productId?: string;
  readonly actorId?: string;
  readonly type?: InventoryMovementType;
  readonly limit?: number;
};

export type InventoryMovement = {
  readonly date: string;
  readonly actorId: string;
  readonly type: InventoryMovementType;
  readonly productId: string;
  readonly baseUnit: BaseUnit;
  readonly quantity: string;
  readonly purchaseId: string;
  readonly purchaseLine: string;
};

type BalanceRow = {
  product_id: string;
  base_unit: BaseUnit;
  quantity: string;
};

type PreparePurchase = (catalog: PostgresProductRepository) => Promise<Purchase>;

export class PostgresInventoryRepository {
  constructor(private readonly database: Pick<Pool, 'connect' | 'query'>) {}

  async listStock(businessId: string, after: string | null, selling = false): Promise<Array<ProductConfiguration & {
    id: string;
    quantity: string;
    hasImage: boolean;
  }>> {
    const result = await this.database.query<ProductConfiguration & { id: string; quantity: string; hasImage: boolean }>(
      `SELECT p.product_id AS id, p.name, p.code, p.base_unit AS "baseUnit", p.formats,
              trim_scale(COALESCE(SUM(m.quantity), 0))::text AS quantity,
              EXISTS (SELECT 1 FROM catalog_product_images AS image
                      WHERE image.business_id = p.business_id AND image.product_id = p.product_id) AS "hasImage"
       FROM catalog_products AS p
       LEFT JOIN inventory_quantities AS m USING (business_id, product_id, base_unit)
       WHERE p.archived_at IS NULL AND p.business_id = $1 AND ($2::text IS NULL OR p.product_id > $2)
       AND (NOT $3::boolean OR NOT p.suspended)
       GROUP BY p.business_id, p.product_id
       ORDER BY p.product_id LIMIT 100`,
      [validateId(businessId), after === null ? null : validateId(after), selling],
    );
    return result.rows;
  }

  async receivePurchase(
    businessId: string, purchaseId: string, actorId: string, input: Purchase | PreparePurchase,
  ): Promise<StoredPurchase> {
    validateId(businessId);
    validateId(purchaseId);
    validateId(actorId);

    const client = await this.database.connect();
    let discardConnection = false;
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))', [businessId, 'loan:' + purchaseId]);
      const reserved = await client.query(
        'SELECT 1 FROM business_loans WHERE business_id=$1 AND purchase_id=$2', [businessId, purchaseId]);
      if (reserved.rowCount) throw new RangeError('La referencia pertenece a un pedido de Cartera');
      const purchase = typeof input === 'function'
        ? await input(new PostgresProductRepository(client))
        : input;
      const stored = await insertPurchase(client, businessId, purchaseId, actorId, purchase);
      await client.query('COMMIT');
      return stored;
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

  async findBalance(businessId: string, productId: string): Promise<ProductBalance | null> {
    const result = await this.database.query<BalanceRow>(
      `SELECT p.product_id, p.base_unit,
              trim_scale(COALESCE(SUM(m.quantity), 0))::text AS quantity
       FROM catalog_products AS p
       LEFT JOIN inventory_quantities AS m
         USING (business_id, product_id, base_unit)
       WHERE p.business_id = $1 AND p.product_id = $2
       GROUP BY p.product_id, p.base_unit`,
      [validateId(businessId), validateId(productId)],
    );
    const row = result.rows[0];
    return row
      ? { productId: row.product_id, baseUnit: row.base_unit, quantity: row.quantity }
      : null;
  }

  async listMovements(businessId: string, filters: MovementFilters = {}): Promise<InventoryMovement[]> {
    const { from, to, productId, actorId, type, limit = 100 } = filters;
    const firstDate = from === undefined ? null : readDate(from, 'Fecha inicial');
    const lastDate = to === undefined ? null : readDate(to, 'Fecha final');
    if (firstDate !== null && lastDate !== null && firstDate > lastDate) {
      throw new RangeError('La fecha inicial debe ser anterior o igual a la fecha final');
    }
    if (type !== undefined && type !== 'purchase-entry') {
      throw new RangeError('El tipo de movimiento no está disponible');
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
      throw new RangeError('El límite debe ser un entero entre 1 y 200');
    }

    const result = await this.database.query<InventoryMovement>(
      `SELECT to_char(movement_date, 'YYYY-MM-DD') AS date,
              actor_id AS "actorId", movement_type AS type, product_id AS "productId",
              base_unit AS "baseUnit", quantity::text AS quantity,
              purchase_id AS "purchaseId", purchase_line::text AS "purchaseLine"
       FROM inventory_movements
       WHERE business_id = $1
         AND ($2::date IS NULL OR movement_date >= $2)
         AND ($3::date IS NULL OR movement_date <= $3)
         AND ($4::text IS NULL OR product_id = $4)
         AND ($5::text IS NULL OR actor_id = $5)
         AND ($6::text IS NULL OR movement_type = $6)
       ORDER BY movement_date DESC, inventory_movements.purchase_id, inventory_movements.purchase_line
       LIMIT $7`,
      [
        validateId(businessId), firstDate, lastDate,
        productId === undefined ? null : validateId(productId),
        actorId === undefined ? null : validateId(actorId),
        type ?? null, limit,
      ],
    );
    return result.rows;
  }
}

export async function insertPurchase(client: import('pg').PoolClient, businessId: string, purchaseId: string,
  actorId: string, purchase: Purchase) {
  const stored = await new PostgresPurchaseRepository(client).create(
    businessId, purchaseId, purchase,
  );
  await client.query(
    `INSERT INTO inventory_movements (
       business_id, purchase_id, purchase_line, product_id, base_unit,
       quantity, movement_type, movement_date, actor_id
     )
     SELECT p.business_id, p.purchase_id, l.position,
            l.line #>> '{movement,productId}', l.line #>> '{movement,baseUnit}',
            coalesce(l.line #>> '{loss,netBase}', l.line #>> '{movement,normalizedQuantity}')::numeric,
            'purchase-entry', p.purchase_date, $3
     FROM purchases AS p
     CROSS JOIN LATERAL jsonb_array_elements(p.lines)
       WITH ORDINALITY AS l(line, position)
     WHERE p.business_id = $1 AND p.purchase_id = $2`,
    [businessId, purchaseId, actorId],
  );
  await recordConfirmation(client, businessId, actorId, 'purchase', purchaseId);
  return stored;
}
