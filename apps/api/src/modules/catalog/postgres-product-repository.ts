import type { Pool } from 'pg';
import { validateId } from '../../domain/identifier';
import { Product, type ProductConfiguration } from './product';

export type StoredProduct = {
  readonly product: Product;
  readonly revision: number;
};

type ProductRow = {
  product_id: string;
  code: string | null;
  name: string;
  base_unit: ProductConfiguration['baseUnit'];
  formats: ProductConfiguration['formats'];
  revision: number;
};

const PRODUCT_COLUMNS = 'product_id, name, code, base_unit, formats, revision';

export class PostgresProductRepository {
  constructor(private readonly database: Pick<Pool, 'query'>) {}

  async findNames(businessId: string, productIds: readonly string[]) {
    if (!productIds.length) return new Map<string, string>();
    const { rows } = await this.database.query<Pick<ProductRow, 'product_id' | 'name'>>(
      'SELECT product_id, name FROM catalog_products WHERE business_id = $1 AND product_id = ANY($2::text[])',
      [validateId(businessId), productIds],
    );
    return new Map(rows.map(({ product_id, name }) => [product_id, name]));
  }

  async create(businessId: string, product: Product): Promise<StoredProduct> {
    const { name, baseUnit, formats } = product.configuration;
    const result = await this.database.query<ProductRow>(
      `INSERT INTO catalog_products (business_id, product_id, name, base_unit, formats, code)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6)
       RETURNING ${PRODUCT_COLUMNS}`,
      [validateId(businessId), product.id, name, baseUnit, JSON.stringify(formats), product.configuration.code ?? null],
    );
    return restoreProduct(result.rows[0]);
  }

  async findById(businessId: string, productId: string): Promise<StoredProduct | null> {
    const result = await this.database.query<ProductRow>(
      `SELECT ${PRODUCT_COLUMNS}
       FROM catalog_products
       WHERE archived_at IS NULL AND business_id = $1 AND product_id = $2`,
      [validateId(businessId), validateId(productId)],
    );
    const row = result.rows[0];
    return row ? restoreProduct(row) : null;
  }

  async update(
    businessId: string,
    product: Product,
    expectedRevision: number,
  ): Promise<StoredProduct | null> {
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 1) {
      throw new RangeError('La revisión anterior debe ser un entero positivo');
    }
    const { name, baseUnit, formats } = product.configuration;
    const result = await this.database.query<ProductRow>(
      `UPDATE catalog_products
       SET code = $7, name = $3, base_unit = $4, formats = $5::jsonb, revision = revision + 1
       WHERE archived_at IS NULL AND business_id = $1 AND product_id = $2 AND revision = $6
       RETURNING ${PRODUCT_COLUMNS}`,
      [
        validateId(businessId), product.id, name, baseUnit,
        JSON.stringify(formats), expectedRevision, product.configuration.code ?? null,
      ],
    );
    const row = result.rows[0];
    return row ? restoreProduct(row) : null;
  }

  /** Usar con el cliente de la transacción que registra la compra. */
  async lockProductsForPurchase(businessId: string, productIds: readonly string[]): Promise<Product[]> {
    return this.lockProducts(businessId, productIds, 'SHARE');
  }

  async lockProductsForSale(businessId: string, productIds: readonly string[]): Promise<Product[]> {
    return this.lockProducts(businessId, productIds, 'NO KEY UPDATE', true);
  }

  async lockForCorrection(businessId: string, productIds: readonly string[]): Promise<Product[]> {
    return this.lockProducts(businessId, productIds, 'NO KEY UPDATE');
  }

  private async lockProducts(
    businessId: string, productIds: readonly string[], mode: 'SHARE' | 'NO KEY UPDATE', selling = false,
  ): Promise<Product[]> {
    const result = await this.database.query<ProductRow & { suspended: boolean }>(
      `SELECT ${PRODUCT_COLUMNS}, suspended
       FROM catalog_products
       WHERE archived_at IS NULL AND business_id = $1 AND product_id = ANY($2::text[])
       ORDER BY product_id FOR ${mode}`,
      [validateId(businessId), productIds.map(validateId)],
    );
    if (selling && result.rows.some(row => row.suspended)) throw new RangeError('Hay un producto suspendido. Actualiza Ventas.');
    return result.rows.map((row) => restoreProduct(row).product);
  }
}

function restoreProduct(row: ProductRow): StoredProduct {
  const product = Product.create(row.product_id, {
    name: row.name, code: row.code ?? undefined,
    baseUnit: row.base_unit,
    formats: row.formats,
  });
  return { product, revision: row.revision };
}
