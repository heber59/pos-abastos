CREATE TABLE catalog_product_images (
  business_id text NOT NULL,
  product_id text NOT NULL,
  content_type text NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp')),
  data bytea NOT NULL CHECK (octet_length(data) BETWEEN 1 AND 65536),
  PRIMARY KEY (business_id, product_id),
  FOREIGN KEY (business_id, product_id) REFERENCES catalog_products (business_id, product_id)
    ON DELETE CASCADE
);
