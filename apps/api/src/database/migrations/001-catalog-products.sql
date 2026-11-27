CREATE TABLE catalog_products (
  business_id text NOT NULL CHECK (btrim(business_id) <> ''),
  product_id text NOT NULL CHECK (btrim(product_id) <> ''),
  name text NOT NULL CHECK (btrim(name) <> ''),
  base_unit text NOT NULL CHECK (base_unit IN ('g', 'unit')),
  formats jsonb NOT NULL CHECK (jsonb_typeof(formats) = 'array'),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  PRIMARY KEY (business_id, product_id)
);
