import type { Pool } from 'pg';
import { validateId } from '../../domain/identifier';
import type { BaseUnit } from '../catalog/product';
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

type BalanceRow = {
  product_id: string;
  base_unit: BaseUnit;
  quantity: string;
};

type PreparePurchase = (catalog: PostgresProductRepository) => Promise<Purchase>;

export class PostgresInventoryRepository {
  constructor(private readonly database: Pick<Pool, 'connect' | 'query'>) {}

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
      const purchase = typeof input === 'function'
        ? await input(new PostgresProductRepository(client))
        : input;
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
                (l.line #>> '{movement,normalizedQuantity}')::numeric,
                'purchase-entry', p.purchase_date, $3
         FROM purchases AS p
         CROSS JOIN LATERAL jsonb_array_elements(p.lines)
           WITH ORDINALITY AS l(line, position)
         WHERE p.business_id = $1 AND p.purchase_id = $2`,
        [businessId, purchaseId, actorId],
      );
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
       LEFT JOIN inventory_movements AS m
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
}
