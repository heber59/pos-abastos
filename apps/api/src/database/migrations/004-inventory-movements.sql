ALTER TABLE catalog_products
  ADD CONSTRAINT catalog_product_base_unit_unique UNIQUE (business_id, product_id, base_unit);

CREATE TABLE inventory_movements (
  business_id text NOT NULL,
  purchase_id text NOT NULL,
  purchase_line bigint NOT NULL CHECK (purchase_line > 0),
  product_id text NOT NULL,
  base_unit text NOT NULL,
  quantity numeric NOT NULL CHECK (quantity > 0 AND quantity < 'Infinity'::numeric),
  movement_type text NOT NULL CHECK (movement_type = 'purchase-entry'),
  movement_date date NOT NULL,
  actor_id text NOT NULL CHECK (btrim(actor_id) <> ''),
  PRIMARY KEY (business_id, purchase_id, purchase_line),
  FOREIGN KEY (business_id, purchase_id) REFERENCES purchases (business_id, purchase_id),
  FOREIGN KEY (business_id, product_id, base_unit)
    REFERENCES catalog_products (business_id, product_id, base_unit)
);

CREATE INDEX inventory_movements_product_idx
  ON inventory_movements (business_id, product_id, base_unit);

CREATE FUNCTION prevent_inventory_movement_rewrite() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Los movimientos de inventario se conservan como historial' USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER inventory_movements_append_only
BEFORE UPDATE OR DELETE OR TRUNCATE ON inventory_movements
FOR EACH STATEMENT EXECUTE FUNCTION prevent_inventory_movement_rewrite();
