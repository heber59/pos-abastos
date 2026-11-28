CREATE TABLE sale_inventory_movements (
  business_id text NOT NULL,
  sale_id text NOT NULL,
  sale_line bigint NOT NULL CHECK (sale_line > 0),
  product_id text NOT NULL,
  base_unit text NOT NULL,
  quantity numeric NOT NULL CHECK (quantity > 0 AND quantity < 'Infinity'::numeric),
  actor_id text NOT NULL CHECK (btrim(actor_id) <> ''),
  PRIMARY KEY (business_id, sale_id, sale_line),
  FOREIGN KEY (business_id, sale_id) REFERENCES sales (business_id, sale_id),
  FOREIGN KEY (business_id, product_id, base_unit)
    REFERENCES catalog_products (business_id, product_id, base_unit)
);

CREATE INDEX sale_inventory_movements_product_idx
  ON sale_inventory_movements (business_id, product_id, base_unit);

CREATE TRIGGER sale_inventory_movements_append_only
BEFORE UPDATE OR DELETE OR TRUNCATE ON sale_inventory_movements
FOR EACH STATEMENT EXECUTE FUNCTION prevent_inventory_movement_rewrite();

CREATE VIEW inventory_quantities AS
SELECT business_id, product_id, base_unit, quantity
FROM inventory_movements
UNION ALL
SELECT business_id, product_id, base_unit, -quantity
FROM sale_inventory_movements;
