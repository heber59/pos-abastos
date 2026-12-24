import { isDeepStrictEqual } from 'node:util';
import type { Pool, PoolClient } from 'pg';
import { recordConfirmation } from '../../database/confirmation-audit';
import { validateId } from '../../domain/identifier';
import { PostgresSaleRepository, type StoredSale } from './postgres-sale-repository';
import type { Sale } from './sale';

type PrepareSale = {
  readonly build: (client: PoolClient) => Promise<Sale>;
  readonly matches: (sale: Sale) => boolean;
  readonly afterInsert?: (client: PoolClient, sale: StoredSale) => Promise<void>;
};

export class SaleConfirmationConflictError extends Error {
  constructor() {
    super('La clave de venta ya existe con otros datos o sin salidas de inventario');
    this.name = 'SaleConfirmationConflictError';
  }
}

export class InsufficientStockError extends Error {
  constructor(readonly productId: string) {
    super('Las existencias no alcanzan para confirmar la venta');
    this.name = 'InsufficientStockError';
  }
}

/** Recibe datos de dominio y un ámbito y operador obtenidos por el llamador confiable. */
export class PostgresSaleConfirmation {
  constructor(private readonly database: Pick<Pool, 'connect'>) {}

  async confirm(businessId: string, saleId: string, actorId: string, input: Sale | PrepareSale): Promise<StoredSale> {
    validateId(businessId);
    validateId(saleId);
    validateId(actorId);
    const client = await this.database.connect();
    let discardConnection = false;
    try {
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))', [businessId, saleId]);
      const repository = new PostgresSaleRepository(client);
      const confirmed = 'build' in input
        ? await this.confirmPrepared(client, repository, businessId, saleId, actorId, input)
        : await this.insertAndRecord(client, repository, businessId, saleId, actorId, input);
      await client.query('COMMIT');
      return confirmed;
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

  private async confirmPrepared(
    client: PoolClient, repository: PostgresSaleRepository,
    businessId: string, saleId: string, actorId: string, input: PrepareSale,
  ): Promise<StoredSale> {
    const previous = await repository.findById(businessId, saleId);
    if (previous !== null) {
      return this.verifyReplay(client, businessId, actorId, previous, input.matches);
    }
    return this.insertAndRecord(client, repository, businessId, saleId, actorId, await input.build(client), input.afterInsert);
  }

  private async insertAndRecord(
    client: PoolClient, repository: PostgresSaleRepository,
    businessId: string, saleId: string, actorId: string, sale: Sale, afterInsert?: PrepareSale['afterInsert'],
  ): Promise<StoredSale> {
    const stored = await repository.createIfAbsent(businessId, saleId, sale, actorId);
    if (stored !== null) {
      await this.recordMovements(client, businessId, actorId, stored);
      await afterInsert?.(client, stored);
      return stored;
    }
    const previous = await repository.findById(businessId, saleId);
    if (previous === null) throw new SaleConfirmationConflictError();
    return this.verifyReplay(client, businessId, actorId, previous, (value) => isDeepStrictEqual(value, sale));
  }

  private async verifyReplay(
    client: PoolClient, businessId: string, actorId: string, previous: StoredSale,
    matches: (sale: Sale) => boolean,
  ): Promise<StoredSale> {
    if (!matches(previous.sale)) throw new SaleConfirmationConflictError();
    const trace = await client.query<{ matches: boolean }>(
      `SELECT COUNT(*) = $3::bigint AND bool_and(actor_id = $4) AS matches
       FROM sale_inventory_movements WHERE business_id = $1 AND sale_id = $2`,
      [businessId, previous.saleId, previous.sale.lines.length, actorId],
    );
    if (!trace.rows[0].matches) throw new SaleConfirmationConflictError();
    return previous;
  }

  private async recordMovements(
    client: PoolClient, businessId: string, actorId: string, stored: StoredSale,
  ): Promise<StoredSale> {
    const productIds = [...new Set(stored.sale.lines.map(({ movement }) => movement.productId))];
    await client.query(
      `SELECT product_id FROM catalog_products
       WHERE business_id = $1 AND product_id = ANY($2::text[])
       ORDER BY product_id FOR NO KEY UPDATE`,
      [businessId, productIds],
    );
    await client.query(
      `INSERT INTO sale_inventory_movements (
         business_id, sale_id, sale_line, product_id, base_unit, quantity, actor_id
       )
       SELECT s.business_id, s.sale_id, l.position,
              l.line #>> '{movement,productId}', l.line #>> '{movement,baseUnit}',
              (l.line #>> '{movement,normalizedQuantity}')::numeric, $3
       FROM sales AS s
       CROSS JOIN LATERAL jsonb_array_elements(s.lines) WITH ORDINALITY AS l(line, position)
       WHERE s.business_id = $1 AND s.sale_id = $2`,
      [businessId, stored.saleId, actorId],
    );
    const insufficient = await client.query<{ product_id: string }>(
      `SELECT product_id FROM inventory_quantities
       WHERE business_id = $1 AND product_id = ANY($2::text[])
       GROUP BY product_id, base_unit HAVING SUM(quantity) < 0
       ORDER BY product_id LIMIT 1`,
      [businessId, productIds],
    );
    const shortage = insufficient.rows[0];
    if (shortage) throw new InsufficientStockError(shortage.product_id);
    await recordConfirmation(client, businessId, actorId, 'sale', stored.saleId);
    return stored;
  }
}
