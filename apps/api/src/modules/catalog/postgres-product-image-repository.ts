import type { Pool } from 'pg';
import { validateId } from '../../domain/identifier';
import type { ProductImage, ProductImageType } from './product-image';

export class PostgresProductImageRepository {
  constructor(private readonly database: Pick<Pool, 'query'>) {}

  async find(businessId: string, productId: string): Promise<ProductImage | null> {
    const result = await this.database.query<{ contentType: ProductImageType; data: Buffer }>(
      `SELECT content_type AS "contentType", data FROM catalog_product_images JOIN catalog_products USING (business_id,product_id)
       WHERE business_id = $1 AND product_id = $2 AND archived_at IS NULL`,
      [validateId(businessId), validateId(productId)],
    );
    return result.rows[0] ?? null;
  }

  async save(businessId: string, productId: string, image: ProductImage): Promise<boolean> {
    const result = await this.database.query(
      `INSERT INTO catalog_product_images (business_id, product_id, content_type, data)
       SELECT business_id, product_id, $3, $4 FROM catalog_products
       WHERE business_id = $1 AND product_id = $2 AND archived_at IS NULL
       FOR SHARE
       ON CONFLICT (business_id, product_id)
       DO UPDATE SET content_type = EXCLUDED.content_type, data = EXCLUDED.data`,
      [validateId(businessId), validateId(productId), image.contentType, image.data],
    );
    return result.rowCount === 1;
  }
}
